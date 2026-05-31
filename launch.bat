@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo [FolderMatrix] Launching via Node.js script...
node launch.js
if %ERRORLEVEL% neq 0 (
    echo.
    echo Exited with code: %ERRORLEVEL%
    pause
)
