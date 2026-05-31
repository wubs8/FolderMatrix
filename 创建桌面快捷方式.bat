@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在创建 FolderMatrix 桌面快捷方式...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0create-shortcut-silent.ps1"
echo.
echo 快捷方式创建完成！桌面已生成 FolderMatrix 图标（静默模式，无CMD窗口）。
pause
