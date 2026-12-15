param(
  [string]$Message = "Update Jadwal Pimpinan"
)

$ErrorActionPreference = "Stop"
$git = "C:\Program Files\Git\cmd\git.exe"

Write-Host "1. Build jadwal-pimpinan-desktop.html & docs/index.html..." -ForegroundColor Cyan
$index = Get-Content -Raw -Encoding UTF8 "Index.html"
$css = Get-Content -Raw -Encoding UTF8 "Stylesheet.html"
$js = Get-Content -Raw -Encoding UTF8 "JavaScript.html"

$shim = @"
<script>
  const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbyqWPjK98P_I4PcBoaaZHyfhCEI6LrPreooFFMoWhlniNnE0X4i2Iu1M-mdMpsCb0Rt/exec';
  if (typeof window.google === 'undefined' || !window.google.script) {
    window.google = {
      script: {
        run: (function() {
          function createRunner(onSuccess, onFailure) {
            async function callApi(action, payload, isGet) {
              try {
                let res;
                if (isGet) {
                  res = await fetch(GAS_API_URL + '?action=' + encodeURIComponent(action), {
                    method: 'GET',
                    redirect: 'follow'
                  });
                } else {
                  res = await fetch(GAS_API_URL, {
                    method: 'POST',
                    body: JSON.stringify({ action: action, payload: payload || {} }),
                    redirect: 'follow'
                  });
                }
                const json = await res.json();
                if (!json.ok) {
                  throw new Error(json.error || 'Terjadi kesalahan pada server Apps Script');
                }
                if (onSuccess) onSuccess(json.data);
              } catch (err) {
                if (onFailure) onFailure(err);
              }
            }
            return {
              withSuccessHandler: (fn) => createRunner(fn, onFailure),
              withFailureHandler: (fn) => createRunner(onSuccess, fn),
              getInitialData: () => callApi('getInitialData', null, true),
              saveSchedule: (payload) => callApi('saveSchedule', payload, false),
              updateScheduleStatus: (id, status) => callApi('updateScheduleStatus', { id, status }, false),
              deleteSchedule: (id) => callApi('deleteSchedule', { id }, false),
              saveSettings: (settings) => callApi('saveSettings', settings, false)
            };
          }
          return createRunner(null, null);
        })()
      }
    };
  }
</script>
"@

$out = $index.Replace("<?!= include('Stylesheet'); ?>", $css).Replace("<?!= include('JavaScript'); ?>", ($shim + "`r`n" + $js))
New-Item -ItemType Directory -Force -Path "docs" | Out-Null
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "jadwal-pimpinan-desktop.html"), $out, [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "docs\index.html"), $out, [System.Text.UTF8Encoding]::new($false))

Write-Host "2. Push & Deploy ke Google Apps Script..." -ForegroundColor Cyan
clasp push --force
clasp deploy -i AKfycbyqWPjK98P_I4PcBoaaZHyfhCEI6LrPreooFFMoWhlniNnE0X4i2Iu1M-mdMpsCb0Rt --description $Message

if (Test-Path ".git") {
  Write-Host "3. Commit & Push ke GitHub..." -ForegroundColor Cyan
  & $git add -A
  & $git commit -m $Message 2>$null
  & $git push
  Write-Host "Selesai! GAS dan GitHub Pages sudah terupdate." -ForegroundColor Green
} else {
  Write-Host "Folder belum terhubung ke Git remote. Jalankan git init & git remote add origin terlebih dahulu." -ForegroundColor Yellow
}
