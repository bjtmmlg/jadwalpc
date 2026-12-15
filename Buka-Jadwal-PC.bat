@echo off
title Server Lokal - Agenda & Jadwal Pimpinan
cd /d "%~dp0"
echo Menjalankan Agenda & Jadwal Pimpinan di http://localhost:8787/ ...
echo Jangan tutup jendela ini selama aplikasi digunakan agar notifikasi desktop tetap aktif.
echo.
start "" "http://localhost:8787/"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$listener = New-Object System.Net.HttpListener;" ^
  "$listener.Prefixes.Add('http://localhost:8787/');" ^
  "$listener.Start();" ^
  "Write-Host 'Server aktif di http://localhost:8787/ (Tekan Ctrl+C atau tutup jendela untuk berhenti)';" ^
  "while ($listener.IsListening) {" ^
  "  $ctx = $listener.GetContext();" ^
  "  $file = Join-Path (Get-Location) 'jadwal-pimpinan-desktop.html';" ^
  "  $bytes = [System.IO.File]::ReadAllBytes($file);" ^
  "  $ctx.Response.ContentType = 'text/html; charset=utf-8';" ^
  "  $ctx.Response.ContentLength64 = $bytes.Length;" ^
  "  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length);" ^
  "  $ctx.Response.Close();" ^
  "}"
