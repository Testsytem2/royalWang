@echo off
title Royal Palace Portal Server
cd /d "%~dp0"
echo Starting Royal Palace Portal Server on http://localhost:8765 ...
start "" http://localhost:8765
python server.py
pause
