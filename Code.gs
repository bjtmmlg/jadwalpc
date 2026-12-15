/**
 * Jadwal Pimpinan - Google Apps Script Backend
 * Database: Google Sheets (otomatis dibuat jika belum ada)
 */

const SHEET_JADWAL = 'Jadwal';
const SHEET_PENGATURAN = 'Pengaturan';
const PROP_SPREADSHEET_ID = 'JADWAL_PIMPINAN_SPREADSHEET_ID';

const JADWAL_HEADERS = [
  'ID',
  'Judul',
  'Tanggal',
  'WaktuMulai',
  'WaktuSelesai',
  'Lokasi',
  'Kategori',
  'Prioritas',
  'Status',
  'PengingatMenit',
  'Catatan',
  'CreatedAt',
  'UpdatedAt',
  'Koordinat'
];

const DEFAULT_SETTINGS = {
  namaPimpinan: 'Pimpinan',
  jabatanPimpinan: 'Direktur / Kepala Bagian',
  defaultPengingatMenit: 15,
  suaraAktif: true,
  jenisSuara: 'chime',
  autoRefreshDetik: 60
};

/**
 * Entry point Web App (mendukung tampilan HTML & API JSON eksternal)
 */
function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';
  if (action === 'getInitialData') {
    try {
      return jsonResponse_({ ok: true, data: getInitialData() });
    } catch (err) {
      return jsonResponse_({ ok: false, error: err.message || String(err) });
    }
  }

  const template = HtmlService.createTemplateFromFile('Index');
  return template
    .evaluate()
    .setTitle('Agenda & Jadwal Pimpinan')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Entry point POST API untuk frontend di luar iframe Google Apps Script
 */
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';
    const payload = body.payload || {};

    let data;
    if (action === 'getInitialData') {
      data = getInitialData();
    } else if (action === 'saveSchedule') {
      data = saveSchedule(payload);
    } else if (action === 'updateScheduleStatus') {
      data = updateScheduleStatus(payload.id, payload.status);
    } else if (action === 'deleteSchedule') {
      data = deleteSchedule(payload.id);
    } else if (action === 'saveSettings') {
      data = saveSettings(payload);
    } else {
      throw new Error('Action tidak dikenal: ' + action);
    }

    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Helper untuk include partial HTML (CSS & JS)
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Mendapatkan atau membuat Spreadsheet database secara otomatis
 */
function getDatabaseSpreadsheet_() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    ensureSheetsExist_(ss);
    return ss;
  }

  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(PROP_SPREADSHEET_ID);
  if (savedId) {
    try {
      ss = SpreadsheetApp.openById(savedId);
      ensureSheetsExist_(ss);
      return ss;
    } catch (err) {
      // Spreadsheet tidak ditemukan / terhapus, buat baru
    }
  }

  ss = SpreadsheetApp.create('Database Jadwal Pimpinan');
  props.setProperty(PROP_SPREADSHEET_ID, ss.getId());
  ensureSheetsExist_(ss);
  return ss;
}

/**
 * Memastikan sheet Jadwal dan Pengaturan tersedia beserta header-nya
 */
function ensureSheetsExist_(ss) {
  let jadwalSheet = ss.getSheetByName(SHEET_JADWAL);
  if (!jadwalSheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getLastRow() === 0 && firstSheet.getName() === 'Sheet1') {
      firstSheet.setName(SHEET_JADWAL);
      jadwalSheet = firstSheet;
    } else {
      jadwalSheet = ss.insertSheet(SHEET_JADWAL);
    }
  }

  if (jadwalSheet.getLastRow() === 0) {
    jadwalSheet.getRange(1, 1, 1, JADWAL_HEADERS.length).setValues([JADWAL_HEADERS]);
    jadwalSheet.getRange(1, 1, 1, JADWAL_HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
    jadwalSheet.setFrozenRows(1);
  } else if (jadwalSheet.getLastColumn() < JADWAL_HEADERS.length) {
    jadwalSheet.getRange(1, JADWAL_HEADERS.length)
      .setValue('Koordinat')
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
  }

  let settingsSheet = ss.getSheetByName(SHEET_PENGATURAN);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_PENGATURAN);
    const rows = [
      ['Key', 'Value'],
      ['namaPimpinan', DEFAULT_SETTINGS.namaPimpinan],
      ['jabatanPimpinan', DEFAULT_SETTINGS.jabatanPimpinan],
      ['defaultPengingatMenit', String(DEFAULT_SETTINGS.defaultPengingatMenit)],
      ['suaraAktif', String(DEFAULT_SETTINGS.suaraAktif)],
      ['jenisSuara', DEFAULT_SETTINGS.jenisSuara],
      ['autoRefreshDetik', String(DEFAULT_SETTINGS.autoRefreshDetik)]
    ];
    settingsSheet.getRange(1, 1, rows.length, 2).setValues(rows);
    settingsSheet.getRange(1, 1, 1, 2)
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
    settingsSheet.setFrozenRows(1);
  }
}

/**
 * Mengambil seluruh data awal untuk frontend
 */
function getInitialData() {
  const ss = getDatabaseSpreadsheet_();
  return {
    schedules: getAllSchedules_(ss),
    settings: getSettings_(ss),
    spreadsheetUrl: ss.getUrl(),
    serverTime: new Date().toISOString()
  };
}

/**
 * Membaca semua jadwal dari sheet Jadwal
 */
function getAllSchedules_(ss) {
  const sheet = ss.getSheetByName(SHEET_JADWAL);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  const values = sheet.getRange(2, 1, lastRow - 1, JADWAL_HEADERS.length).getValues();
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';

  return values
    .filter(row => row[0] !== '' && row[1] !== '')
    .map(row => ({
      id: String(row[0]),
      judul: String(row[1]),
      tanggal: formatDateCell_(row[2], tz),
      waktuMulai: formatTimeCell_(row[3], tz),
      waktuSelesai: formatTimeCell_(row[4], tz),
      lokasi: String(row[5] || ''),
      kategori: String(row[6] || 'Rapat'),
      prioritas: String(row[7] || 'Sedang'),
      status: String(row[8] || 'Terjadwal'),
      pengingatMenit: Number(row[9]) >= 0 ? Number(row[9]) : 15,
      catatan: String(row[10] || ''),
      createdAt: String(row[11] || ''),
      updatedAt: String(row[12] || ''),
      koordinat: String(row[13] || '')
    }))
    .sort((a, b) => {
      const dtA = `${a.tanggal} ${a.waktuMulai}`;
      const dtB = `${b.tanggal} ${b.waktuMulai}`;
      return dtA.localeCompare(dtB);
    });
}

function formatDateCell_(val, tz) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function formatTimeCell_(val, tz) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, tz, 'HH:mm');
  }
  const str = String(val).trim();
  if (/^\d{1,2}:\d{2}$/.test(str)) {
    const parts = str.split(':');
    return `${parts[0].padStart(2, '0')}:${parts[1]}`;
  }
  return str;
}

/**
 * Menyimpan jadwal baru atau memperbarui jadwal yang sudah ada
 */
function saveSchedule(payload) {
  if (!payload || !payload.judul || !payload.tanggal || !payload.waktuMulai) {
    throw new Error('Judul, tanggal, dan waktu mulai wajib diisi.');
  }

  const ss = getDatabaseSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_JADWAL);
  const nowIso = new Date().toISOString();
  const isUpdate = Boolean(payload.id);
  const id = isUpdate ? String(payload.id) : `JDW-${Utilities.getUuid().slice(0, 8).toUpperCase()}`;

  const rowData = [
    id,
    String(payload.judul).trim(),
    String(payload.tanggal).trim(),
    String(payload.waktuMulai).trim(),
    String(payload.waktuSelesai || '').trim(),
    String(payload.lokasi || '').trim(),
    String(payload.kategori || 'Rapat'),
    String(payload.prioritas || 'Sedang'),
    String(payload.status || 'Terjadwal'),
    Number(payload.pengingatMenit) >= 0 ? Number(payload.pengingatMenit) : 15,
    String(payload.catatan || '').trim(),
    isUpdate ? String(payload.createdAt || nowIso) : nowIso,
    nowIso,
    String(payload.koordinat || '').trim()
  ];

  const lastRow = sheet.getLastRow();
  if (isUpdate && lastRow > 1) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat().map(String);
    const idx = ids.indexOf(id);
    if (idx !== -1) {
      const targetRow = idx + 2;
      if (!payload.createdAt) {
        rowData[11] = String(sheet.getRange(targetRow, 12).getValue() || nowIso);
      }
      sheet.getRange(targetRow, 1, 1, JADWAL_HEADERS.length).setValues([rowData]);
      // Format kolom tanggal & waktu sebagai plain text agar tidak berubah format otomatis oleh Sheets
      sheet.getRange(targetRow, 3, 1, 3).setNumberFormat('@');
      return {
        success: true,
        schedules: getAllSchedules_(ss),
        savedId: id
      };
    }
  }

  const nextRow = lastRow + 1;
  sheet.getRange(nextRow, 1, 1, JADWAL_HEADERS.length).setValues([rowData]);
  sheet.getRange(nextRow, 3, 1, 3).setNumberFormat('@');

  return {
    success: true,
    schedules: getAllSchedules_(ss),
    savedId: id
  };
}

/**
 * Mengubah status jadwal dengan cepat
 */
function updateScheduleStatus(id, newStatus) {
  if (!id || !newStatus) {
    throw new Error('ID dan status wajib diisi.');
  }
  const ss = getDatabaseSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_JADWAL);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    throw new Error('Data jadwal tidak ditemukan.');
  }

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat().map(String);
  const idx = ids.indexOf(String(id));
  if (idx === -1) {
    throw new Error('Jadwal tidak ditemukan.');
  }

  const targetRow = idx + 2;
  sheet.getRange(targetRow, 9).setValue(String(newStatus));
  sheet.getRange(targetRow, 13).setValue(new Date().toISOString());

  return {
    success: true,
    schedules: getAllSchedules_(ss)
  };
}

/**
 * Menghapus jadwal berdasarkan ID
 */
function deleteSchedule(id) {
  if (!id) {
    throw new Error('ID jadwal wajib diisi.');
  }
  const ss = getDatabaseSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_JADWAL);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return { success: true, schedules: [] };
  }

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues().flat().map(String);
  const idx = ids.indexOf(String(id));
  if (idx !== -1) {
    sheet.deleteRow(idx + 2);
  }

  return {
    success: true,
    schedules: getAllSchedules_(ss)
  };
}

/**
 * Membaca pengaturan dari sheet Pengaturan
 */
function getSettings_(ss) {
  const sheet = ss.getSheetByName(SHEET_PENGATURAN);
  const lastRow = sheet.getLastRow();
  const result = Object.assign({}, DEFAULT_SETTINGS);
  if (lastRow <= 1) return result;

  const rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  rows.forEach(([key, val]) => {
    const k = String(key).trim();
    if (!k) return;
    if (k === 'suaraAktif') {
      result[k] = String(val).toLowerCase() === 'true';
    } else if (k === 'defaultPengingatMenit' || k === 'autoRefreshDetik') {
      const num = Number(val);
      if (!isNaN(num)) result[k] = num;
    } else {
      result[k] = String(val);
    }
  });
  return result;
}

/**
 * Menyimpan pengaturan aplikasi
 */
function saveSettings(newSettings) {
  const ss = getDatabaseSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_PENGATURAN);
  const merged = Object.assign({}, DEFAULT_SETTINGS, newSettings || {});

  const rows = [
    ['Key', 'Value'],
    ['namaPimpinan', String(merged.namaPimpinan || DEFAULT_SETTINGS.namaPimpinan)],
    ['jabatanPimpinan', String(merged.jabatanPimpinan || DEFAULT_SETTINGS.jabatanPimpinan)],
    ['defaultPengingatMenit', String(Number(merged.defaultPengingatMenit) >= 0 ? Number(merged.defaultPengingatMenit) : 15)],
    ['suaraAktif', String(Boolean(merged.suaraAktif))],
    ['jenisSuara', String(merged.jenisSuara || 'chime')],
    ['autoRefreshDetik', String(Number(merged.autoRefreshDetik) >= 15 ? Number(merged.autoRefreshDetik) : 60)]
  ];

  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  sheet.getRange(1, 1, 1, 2)
    .setFontWeight('bold')
    .setBackground('#0f172a')
    .setFontColor('#ffffff');

  return {
    success: true,
    settings: getSettings_(ss)
  };
}
