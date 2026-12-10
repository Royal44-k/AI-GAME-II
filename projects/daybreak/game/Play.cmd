@echo off
setlocal DisableDelayedExpansion
set "DEPOT_ENTRY=%~dp0index.html"
if not exist "%DEPOT_ENTRY%" (
    echo Extract the entire game folder before starting Play.cmd.
    pause
    exit /b 1
)

set "DEPOT_BROWSER="
for %%B in (
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
    "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    "%LocalAppData%\Google\Chrome\Application\chrome.exe"
) do if not defined DEPOT_BROWSER if exist "%%~B" set "DEPOT_BROWSER=%%~B"

if not defined DEPOT_BROWSER goto default_browser
rem A file URI keeps spaces, Unicode and literal # characters in the folder name.
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $entry=[Uri]::new($env:DEPOT_ENTRY).AbsoluteUri; Start-Process -FilePath $env:DEPOT_BROWSER -ArgumentList ('--app=' + $entry)"
if not errorlevel 1 exit /b 0

:default_browser
start "" "%DEPOT_ENTRY%"
exit /b %errorlevel%
