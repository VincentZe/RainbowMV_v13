param(
    [ValidateSet('reactor','forge','compute')][string]$Shot = 'reactor',
    [ValidateSet('build','proof','stills','frames')][string]$Job = 'proof',
    [string]$Times = '', [int]$Samples = 0, [int]$First = 1, [int]$Last = 0,
    [switch]$KeyOnly, [switch]$Resume,
    [string]$Blender = ''
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../local_paths.ps1')
if (!$Blender) { $Blender = Get-RainbowPath 'RF_MATCH_BLENDER' 'blender' }
$wave = '1'
$env:MATCH_BLENDER_FINAL_RENDER_TIMEOUT_S = '240'
$env:MATCH_PT_WAVEFRONT_V1 = $wave
$env:MATCH_PT_WAVEFRONT_SPLIT_V1 = $wave
$env:MATCH_PT_WAVEFRONT_SPLIT_SHADE_V1 = $wave
$env:MATCH_PT_WAVEFRONT_SPLIT_SHADOW_V1 = $wave
$env:MATCH_PT_WAVEFRONT_TRIM_MEGAKERNEL_V1 = $wave
if (!$env:MATCH_SHADER_CACHE_DIR) { $env:MATCH_SHADER_CACHE_DIR = Get-RainbowPath 'MATCH_SHADER_CACHE_DIR' (Join-Path $PSScriptRoot '../../out/match/cache') }
$opts = @($Shot, $Job, '--samples', $Samples, '--first', $First, '--last', $Last)
if ($Times) { $opts += @('--times', $Times) }
if ($KeyOnly) { $opts += '--key-only' }
if ($Resume) { $opts += '--resume' }
& $Blender -b --factory-startup --python-exit-code 1 --python (Join-Path $PSScriptRoot 'take.py') -- @opts
if ($LASTEXITCODE -ne 0) { throw "Blender failed ($LASTEXITCODE)" }
