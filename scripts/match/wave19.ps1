param([ValidateSet('forge','reactor','compute','all')][string]$Shot='all',
      [int]$First=1, [int]$Last=0)
$ErrorActionPreference='Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$out = Join-Path $root 'out/match/w19'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$env:MATCH_BLENDER_FINAL_RENDER_TIMEOUT_S='240'
$limits = [ordered]@{forge=156;reactor=240;compute=270}
foreach($name in $limits.Keys){
    if($Shot -ne 'all' -and $Shot -ne $name){continue}
    $end = if($Last){$Last}else{$limits[$name]}
    if($First -lt 1 -or $end -lt $First -or $end -gt $limits[$name]){throw 'Invalid frame range'}
    $log = Join-Path $out "$name-$First-$end.log"
    Write-Output "Wave 19 $name $First..$end -> $log"
    & "$root/match_render/match_isolated.cmd" -b --disable-autoexec --python-exit-code 1 --python "$PSScriptRoot/wave19.py" -- $name $First $end *> $log
    if($LASTEXITCODE -ne 0){throw "Match failed, check $log"}
}
