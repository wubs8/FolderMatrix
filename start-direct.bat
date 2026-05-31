@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo [FolderMatrix] Starting directly via npx electron...
echo [FolderMatrix] This bypasses start.ps1 checks.
echo.
npx electron .
if %ERRORLEVEL% neq 0 (
    echo.
    echo [FolderMatrix] App exited with code: %ERRORLEVEL%
    pause
)
