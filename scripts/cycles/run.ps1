# This wrapper only changes the child environment while the command is active.
# Examples: .\scripts\cycles\run.ps1 status
#           .\scripts\cycles\run.ps1 plates reactor
#           .\scripts\cycles\run.ps1 compose --list '3664-3686,3687-4477'
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$OutputRoot = Join-Path $Root 'out/cycles'
. (Join-Path $Root 'scripts/local_paths.ps1')
$BlenderExe = Get-RainbowPath 'RF_CYCLES_BLENDER' 'blender'
$Variables = @{
    BLENDER_USER_RESOURCES = Join-Path $OutputRoot 'state'
    BLENDER_USER_CONFIG = Join-Path $OutputRoot 'state/config'
    BLENDER_USER_SCRIPTS = Join-Path $OutputRoot 'state/scripts'
    TEMP = Join-Path $OutputRoot 'state/tmp'
    TMP = Join-Path $OutputRoot 'state/tmp'
    PYTHONNOUSERSITE = '1'
}
$OldVariables = @{}
$JobName = 'status'
$Options = @()
if ($args.Length -gt 0) { $JobName = $args[0] }
if ($args.Length -gt 1) { $Options = $args[1..($args.Length-1)] }
$ShotList = @('title','tower','hall','forge','feed','inspection','reactor','arena','optics','compute')
function Invoke-RenderProgram([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program returned $LASTEXITCODE" }
}
function Invoke-CyclesBlender([string]$Script,[string[]]$Arguments) {
    if (-not (Get-Command -Name $BlenderExe -CommandType Application -ErrorAction SilentlyContinue)) { throw 'Set RF_CYCLES_BLENDER to a Blender installation with Cycles and OptiX.' }
    $RunArgs = @('-b','--factory-startup','--disable-autoexec','--python-exit-code','1','-P',"scripts/cycles/$Script.py",'--')
    Invoke-RenderProgram $BlenderExe ($RunArgs + $Arguments)
}
function Invoke-CyclesPython([string]$Script,[string[]]$Arguments) {
    Invoke-RenderProgram 'python' (@('-B',"scripts/cycles/$Script.py") + $Arguments)
}
Push-Location -LiteralPath $Root
try {
    foreach ($k in $Variables.Keys) {
        $OldVariables[$k] = [Environment]::GetEnvironmentVariable($k,'Process')
        [Environment]::SetEnvironmentVariable($k,$Variables[$k],'Process')
    }
    foreach ($dir in @('state','state/config','state/scripts','state/tmp')) {
        [void][IO.Directory]::CreateDirectory((Join-Path $OutputRoot $dir))
    }
    switch ($JobName) {
        'status' {
            foreach ($Shot in $ShotList) {
                $Source = Join-Path $OutputRoot "qc/$Shot-source.json"
                if (-not (Test-Path -LiteralPath $Source)) { Write-Output "$Shot - no validation yet";continue }
                $Info = Get-Content -LiteralPath $Source -Raw | ConvertFrom-Json
                $PlateDir = Join-Path $OutputRoot "plates/$Shot"
                $Count = @(Get-ChildItem -LiteralPath $PlateDir -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^\d{5}\.png$' }).Count
                '{0,-12} {1,4} / {2,4}   F{3:00000} - F{4:00000}' -f $Shot,$Count,$Info.frames,$Info.globalFirst,($Info.globalFirst+$Info.frames-1)
            }
        }
        'capture' { Invoke-RenderProgram 'node' (@('scripts/cycles/export.mjs') + $Options) }
        'build' {
            if (-not $Options.Length) { throw 'Specify one or more shots to build. Existing .blend files of those shots will be replaced.' }
            Invoke-CyclesBlender 'build' $Options
        }
        'check' { Invoke-CyclesBlender 'check' $Options }
        'details' { Invoke-CyclesBlender 'detail_check' @() }
        'proof' { Invoke-CyclesBlender 'render' (@('proof') + $Options) }
        'vortex' { Invoke-CyclesBlender 'master_reactor' $Options }
        'delivery' { Invoke-CyclesPython 'delivery' $Options }
        'plates' {
            if (-not $Options.Length) { $Options = $ShotList }
            Invoke-CyclesBlender 'render' (@('plates') + $Options)
        }
        'compose' {
            if (-not $Options.Length) {
                $List = Invoke-CyclesPython 'mux' @('--ranges')
                $Options = @('--list',$List)
            }
            Invoke-RenderProgram 'node' (@('scripts/cycles/composite.mjs') + $Options)
        }
        'mux' { Invoke-CyclesPython 'mux' $Options }
        'audit' { Invoke-CyclesPython 'audit' $Options }
        'preview' { Invoke-CyclesPython 'preview' @() }
        'final' {
            Invoke-CyclesPython 'mux' @()
            Invoke-CyclesPython 'audit' @('--final')
            Invoke-CyclesPython 'preview' @()
            Invoke-CyclesPython 'contact' @()
        }
        default { throw 'Use status, capture, build, check, details, proof, plates, vortex, compose, mux, audit, preview, delivery or final.' }
    }
} finally {
    foreach ($k in $OldVariables.Keys) {
        [Environment]::SetEnvironmentVariable($k,$OldVariables[$k],'Process')
    }
    Pop-Location
}
