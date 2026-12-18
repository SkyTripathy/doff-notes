@echo off
title Vector Notes
cd /d "%~dp0"
if exist "release\Vector-Notes-win-x64\Vector Notes.exe" (
    start "" "release\Vector-Notes-win-x64\Vector Notes.exe"
) else (
    echo Building Vector Notes application...
    call npm.cmd run package:portable
    start "" "release\Vector-Notes-win-x64\Vector Notes.exe"
)
exit
