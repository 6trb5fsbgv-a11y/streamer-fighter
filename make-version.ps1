# Erstellt play/version.json neu (für das automatische Update der Windows-App).
# Benutzung:  .\make-version.ps1 1.9.0 "Was ist neu (kurz)"
# Danach committen und pushen: Alle Apps sehen beim nächsten Start „Update laden“.
param([Parameter(Mandatory = $true)][string]$Version, [string]$Notes = '')
$play = Join-Path $PSScriptRoot 'play'
$files = Get-ChildItem $play -Recurse -File |
  Where-Object { $_.Name -ne 'version.json' } |
  ForEach-Object { $_.FullName.Substring($play.Length + 1).Replace('\', '/') } |
  Sort-Object
$obj = [ordered]@{ version = $Version; notes = $Notes; files = @($files) }
$json = $obj | ConvertTo-Json -Depth 3
[IO.File]::WriteAllText((Join-Path $play 'version.json'), $json, (New-Object Text.UTF8Encoding($false)))
Write-Host "play/version.json -> Version $Version ($($files.Count) Dateien)"
