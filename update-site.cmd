@echo off
chcp 65001 >nul
title Bilal Philo - Update Site
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-site.ps1" %*
echo.
pause
