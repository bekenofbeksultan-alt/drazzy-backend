@echo off
cd /d "%~dp0"
call npm ci --ignore-scripts || goto end
call npm ci --prefix web --ignore-scripts || goto end
call :check || goto end
pushd web
call npx vite build || (popd & goto end)
popd
call npm test || goto end
echo DRAZZY http://localhost:3000
call npm start
:end
pause
exit /b

:check
rem tsc crashes when its files are past the Windows 260-character path limit,
rem so a long folder path is checked through a temporary drive letter.
set "HERE=%~dp0"
if "%HERE:~140,1%"=="" (
  call :types
  exit /b
)
set "DRV="
for %%D in (Z Y X W V U T S R Q P) do if not defined DRV (
  subst %%D: "%~dp0." >nul 2>&1 && set "DRV=%%D:"
)
if not defined DRV (
  echo No free drive letter: move this folder to a shorter path.
  exit /b 1
)
pushd %DRV%\
call :types
set "RC=%ERRORLEVEL%"
popd
subst %DRV% /d
exit /b %RC%

:types
call npm run check || exit /b 1
call npm run check --prefix web
exit /b
