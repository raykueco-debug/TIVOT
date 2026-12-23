#!/bin/bash
# 放 STOP、等排程退出，拿掉 STOP —— 由看門狗（comfy_watchdog.py）在 15 秒內用新版重開排程與防睡（不要自己開，免得開兩個）
cd "$(dirname "$0")"
touch STOP
while [ "$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | ? {\$_.CommandLine -match 'bg_queue.py'}).Count")" != "0" ]; do sleep 20; done
rm -f STOP
echo released $(date +%H:%M)
