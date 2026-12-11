@echo off
rem MadeByZack: double-click to put Gemini's answers live. Always runs the latest script from GitHub.
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; irm https://raw.githubusercontent.com/Zbrittain/madebyzack/main/tools/push-gemini.ps1 | iex"
echo.
pause
