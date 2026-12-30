@echo off
cd /d "%~dp0"
echo Abra http://127.0.0.1:4174 para clientes
echo Recepcion http://127.0.0.1:4174/recepcion.html
node server.js
pause
