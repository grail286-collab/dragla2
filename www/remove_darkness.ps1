# remove_darkness.ps1 — полное удаление режима «Время тьмы» (t154) из «Логова дракона 3D».
# Запуск: двойной щелчок по remove_darkness.bat (или: powershell -ExecutionPolicy Bypass -File remove_darkness.ps1)
# Что делает:
#   1) вырезает из index.html все блоки между маркерами DARKNESS:BEGIN и DARKNESS:END (включая строки маркеров);
#   2) удаляет файлы режима: darkness.js, darkness_data.js, DARKNESS_README.txt, remove_darkness.bat, remove_darkness.ps1.
# Перед правкой кладёт копию index.html рядом: index.html.with_darkness.bak
$ErrorActionPreference = 'Stop'
$dir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$html = Join-Path $dir 'index.html'
if (-not (Test-Path $html)) { Write-Host 'index.html не найден рядом со скриптом.'; exit 1 }
$enc  = New-Object System.Text.UTF8Encoding($false)          # UTF-8 без BOM, как в исходном файле
$text = [System.IO.File]::ReadAllText($html, $enc)
$lines = $text.Split([char]10)                                 # \r (если есть) остаётся в конце строк
$out = New-Object System.Collections.Generic.List[string]
$skip = $false; $blocks = 0
foreach ($ln in $lines) {
  if (-not $skip -and $ln.Contains('DARKNESS:BEGIN')) { $skip = $true; $blocks++; continue }
  if ($skip) { if ($ln.Contains('DARKNESS:END')) { $skip = $false }; continue }
  $out.Add($ln)
}
if ($skip) { Write-Host 'Ошибка: нет закрывающего DARKNESS:END — index.html не изменён.'; exit 2 }
if ($blocks -gt 0) {
  Copy-Item $html (Join-Path $dir 'index.html.with_darkness.bak') -Force
  [System.IO.File]::WriteAllText($html, ($out -join "`n"), $enc)
}
Write-Host "Вырезано блоков из index.html: $blocks"
foreach ($f in 'darkness.js','darkness_data.js','DARKNESS_README.txt','remove_darkness.bat') {
  $p = Join-Path $dir $f
  if (Test-Path $p) { Remove-Item $p -Force; Write-Host "Удалён: $f" }
}
Write-Host 'Режим «Время тьмы» удалён. Копия прежнего index.html: index.html.with_darkness.bak (можно удалить).'
Remove-Item $MyInvocation.MyCommand.Path -Force
