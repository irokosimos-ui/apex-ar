@echo off
cd /d "%~dp0"
if not exist node_modules\ws call npm.cmd ci --ignore-scripts --no-audit --no-fund
if not exist node_modules\ws (pause & exit /b)
echo Open http://127.0.0.1:8080/join
node server.cjs
pause
