@echo off
cd /d "%~dp0"
call npm ci --ignore-scripts || goto end
call npm run check || goto end
call npm run build || goto end
call npm test || goto end
echo DRAZZY http://localhost:3000
call npm start
:end
pause
