@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules (
  echo Paketler kuruluyor...
  call npm install || goto :hata
)
if not exist client\dist\index.html (
  echo Arayuz derleniyor...
  call npm run build || goto :hata
)
start "" http://localhost:3001
call npm start
goto :eof
:hata
echo Bir hata olustu.
pause
