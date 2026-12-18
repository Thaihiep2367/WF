@echo off
title Word Farm Pixel 2D — Launcher (3 Mon Hoc)
echo ====================================================================
echo   WORD FARM PIXEL 2D (Pixel2DST) — KHOI DONG NHANH FRONT-END GAME
echo ====================================================================
echo [Meo]: Neu muon noi PostgreSQL that, hay chay them cua so thu 2:
echo        dotnet run --project 2_OOP_CSharp_IN4211\WordFarm.API
echo.
cd /d "%~dp01_FrontEnd_IN4529"
start "" "http://localhost:5175"
npm run dev
