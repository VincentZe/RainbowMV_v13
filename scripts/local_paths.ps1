# Keep overrides scoped to the caller. Do not execute .env.local as PowerShell.
function Get-RainbowPath([string]$Name, [string]$Fallback) {
    $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ($value) { return $value }
    $file = Join-Path (Split-Path -Parent $PSScriptRoot) '.env.local'
    if (Test-Path -LiteralPath $file -PathType Leaf) {
        foreach ($line in Get-Content -LiteralPath $file -Encoding utf8) {
            $key, $path = $line -split '=', 2
            if ($key.Trim() -eq $Name -and $path -and $path.Trim()) { return $path.Trim() }
        }
    }
    return $Fallback
}
