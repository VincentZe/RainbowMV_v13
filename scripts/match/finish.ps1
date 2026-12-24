param([ValidateSet('forge','reactor','compute','all')][string]$Shot='all')
$ErrorActionPreference='Stop'
$dir = (Resolve-Path "$PSScriptRoot/../../out/match/w19").Path
foreach($name in 'forge','reactor','compute'){
    if($Shot -ne 'all' -and $name -ne $Shot){continue}
    $meta = Get-Content -Raw -LiteralPath "$dir/$name/settings.json" | ConvertFrom-Json
    $stem = "${name}_$($meta.start)_$($meta.end)_fx"
    node "$PSScriptRoot/../render.mjs" video --match --from $meta.start --to $meta.end --fps 30 --crf 14 --threads 8 --out "$dir/$stem.partial.mp4"
    if($LASTEXITCODE -ne 0){throw "$name composite failed"}
    $frames = ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$dir/$stem.partial.mp4"
    if($LASTEXITCODE -ne 0 -or [int]$frames -ne $meta.count){throw "$name frame count mismatch"}
    Move-Item -LiteralPath "$dir/$stem.partial.mp4" -Destination "$dir/$stem.mp4" -Force
}
