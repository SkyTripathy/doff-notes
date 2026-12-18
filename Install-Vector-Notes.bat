@echo off
title Install Vector Notes
cd /d "%~dp0"
if exist "release\Vector-Notes-Setup.exe" (
    start "" "release\Vector-Notes-Setup.exe"
) else (
    echo Building Vector Notes installer...
    call npm.cmd run package:all
    start "" "release\Vector-Notes-Setup.exe"
)
exit
