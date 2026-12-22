@echo off
cd /d "%~dp0"
set HOST=127.0.0.1
set PORT=3077
set APP_ORIGIN=http://127.0.0.1:3077
if not defined ADMIN_EMAIL set /p ADMIN_EMAIL=请输入管理员邮箱: 
if not defined ADMIN_EMAIL exit /b 1
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:3077"
node server.js
pause
