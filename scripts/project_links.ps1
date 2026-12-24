$ErrorActionPreference = 'Stop'
$root = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..')).FullName
# Restore missing relative file links only. Never replace a local copy.
$delivery = @{
    master = @('Clean_1080p30.mp4')
    cover = @('Cover_4K.png', 'Cover_1080p.jpg', 'Layered_4K.psd')
    extras = @('Daily.csv', 'Timeline.png')
}
foreach ($group in $delivery.Keys) {
    $base = if ($group -eq 'master') { 'out\cycles\storm\previews' } else { 'out\cover\delivery' }
    $folder = Join-Path $root "delivery\$group"
    [IO.Directory]::CreateDirectory($folder) | Out-Null
    foreach ($suffix in $delivery[$group]) {
        $name = "Rainbow_Factory_$suffix"
        if (-not (Test-Path -LiteralPath (Join-Path $root "$base\$name") -PathType Leaf)) {
            throw "Missing delivery source: $base\$name"
        }
        $file = Join-Path $folder $name
        $target = "..\..\$base\$name"
        if (-not (Test-Path -LiteralPath $file)) {
            Push-Location -LiteralPath $folder
            try {
                cmd.exe /d /c mklink $name $target
                if ($LASTEXITCODE -ne 0) { throw "Could not link $file" }
            } finally {
                Pop-Location
            }
        }
        $link = Get-Item -LiteralPath $file
        if ($link.LinkType -ne 'SymbolicLink' -or $link.Target -ne $target) {
            throw "Existing file left unchanged: $file"
        }
        Write-Output "delivery/$group/$name"
    }
}
