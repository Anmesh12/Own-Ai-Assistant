@echo off
setlocal
title Ada - Multimodal AI Agent

echo ======================================================
echo           ADA - MULTIMODAL AI AGENT
echo      Windows One-Click Launcher and Setup
echo ======================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js is not installed or not found in your PATH.
    echo Please download and install Node.js (version 18 or newer) from:
    echo https://nodejs.org/
    echo.
    echo After installing, restart this file.
    pause
    exit /b 1
)

node "%~dp0setup.js" %*
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] An error occurred while running setup.
    pause
)
