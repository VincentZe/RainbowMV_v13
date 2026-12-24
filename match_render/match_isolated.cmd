@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "BASE=%~dp0Match-W19-3d262793c"
set "STATE=%BASE%\state"
set "ADDON=%BASE%\scripts\addons\blender_match"
set "BIN=%ADDON%\bin"
for %%F in ("%BASE%\host\blender.exe" "%BASE%\host\5.3\scripts\modules\bpy\__init__.py" "%ADDON%\__init__.py" "%BIN%\match_bridge.dll" "%BIN%\Match.dll" "%BIN%\slang-compiler.dll" "%BIN%\match_shader_compile_worker.exe") do (
    if not exist "%%~F" (
        echo [Match] Missing file "%%~F" 1>&2
        exit /b 2
    )
)
for %%D in (shader-cache workers config datafiles extensions tmp logs) do (
    if not exist "%STATE%\%%D\" mkdir "%STATE%\%%D"
    if not exist "%STATE%\%%D\" (
        echo [Match] Cannot create "%STATE%\%%D" 1>&2
        exit /b 3
    )
)

rem Use the bundled host, scripts and libraries even from a development shell.
for %%V in (BLENDER_SYSTEM_RESOURCES BLENDER_SYSTEM_SCRIPTS BLENDER_SYSTEM_PYTHON BLENDER_SYSTEM_DATAFILES BLENDER_SYSTEM_EXTENSIONS BLENDER_USER_RESOURCES PYTHONHOME PYTHONPATH) do set "%%V="
set "BLENDER_USER_SCRIPTS=%BASE%\scripts"
set "BLENDER_USER_CONFIG=%STATE%\config"
set "BLENDER_USER_DATAFILES=%STATE%\datafiles"
set "BLENDER_USER_EXTENSIONS=%STATE%\extensions"
set "TEMP=%STATE%\tmp"
set "TMP=%TEMP%"
set "MATCH_BRIDGE_LIB=%BIN%\match_bridge.dll"
set "MATCH_BRIDGE_DLL=%MATCH_BRIDGE_LIB%"
set "MATCH_BRIDGE_DLL_DIRS=%BIN%"
set "MATCH_BRIDGE_LIB_STRICT=1"
set "MATCH_BRIDGE_EXPECTED_ADDON_ROOT=%ADDON%"
set "MATCH_BRIDGE_EXPECTED_SHA256=2e1a0b11b23a8d182e13757b34a358c979b61260a0b7a8713b12a329ce8be246"
set "MATCH_BRIDGE_DEBUG_LOG_DIR=%STATE%\logs"
set "MATCH_DISABLE_PREFS_SAVE=1"
set "MATCH_BLENDER_SAVE_PREFS=0"

rem Never inherit a cache, compiler or artifact repository from another release.
set "MATCH_SHADER_CACHE_DIR=%STATE%\shader-cache"
set "MATCH_SHADER_COMPILE_WORKER=%BIN%\match_shader_compile_worker.exe"
set "MATCH_SHADER_WORKER_SNAPSHOT_DIR=%STATE%\workers"
set "MATCH_SHADER_ARTIFACT_DIR=0"
set "MATCH_SHADER_DEBUG_SOURCE_DIR="
set "MATCH_PT_WAVEFRONT_V1=1"
set "MATCH_PT_WAVEFRONT_SPLIT_V1=1"
set "MATCH_PT_WAVEFRONT_SPLIT_SHADE_V1=1"
set "MATCH_PT_WAVEFRONT_SPLIT_SHADOW_V1=1"
set "MATCH_PT_WAVEFRONT_TRIM_MEGAKERNEL_V1=1"

echo [Match W19 3d262793c] MATCH_SHADER_CACHE_DIR="%MATCH_SHADER_CACHE_DIR%"
"%BASE%\host\blender.exe" --factory-startup --addons blender_match %*
exit /b %errorlevel%
