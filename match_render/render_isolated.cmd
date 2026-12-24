@echo off
setlocal EnableExtensions DisableDelayedExpansion
if "%~1"=="" (
    echo Usage: render_isolated.cmd --resume [--first 1 --last 240 --samples 32]
    echo        render_isolated.cmd --help
    exit /b 0
)
"%~dp0match_isolated.cmd" -b --disable-autoexec --python-exit-code 1 --python "%~dp0render_match_720p.py" -- %*
