$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Start-Process -FilePath "node" -ArgumentList "$projectRoot\launch.js" -WorkingDirectory $projectRoot -WindowStyle Hidden -Wait
