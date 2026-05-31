$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$desktop = [Environment]::GetFolderPath('Desktop')

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut("$desktop\FolderMatrix.lnk")
$sc.TargetPath = "powershell.exe"
$sc.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$projectRoot\launch-silent.ps1`""
$sc.WorkingDirectory = "$projectRoot"
$sc.Description = 'FolderMatrix - Disk Folder Management Tool'

$iconPath = "$projectRoot\node_modules\electron\dist\electron.exe"
if (Test-Path $iconPath) {
    $sc.IconLocation = "$iconPath, 0"
}

$sc.Save()
Write-Host "OK"
