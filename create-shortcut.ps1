$ws = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

$sc = $ws.CreateShortcut("$desktop\FolderMatrix.lnk")
$sc.TargetPath = "powershell.exe"
$sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$projectRoot\start.ps1`""
$sc.WorkingDirectory = $projectRoot
$sc.Description = 'FolderMatrix - Disk Folder Management Tool'

$iconPath = "$projectRoot\node_modules\electron\dist\electron.exe"
if (Test-Path $iconPath) {
    $sc.IconLocation = "$iconPath, 0"
}

$sc.Save()
Write-Host "OK"
