@echo off
cd /d "%~dp0"
start "" http://localhost:4175
node server.cjs
pause
