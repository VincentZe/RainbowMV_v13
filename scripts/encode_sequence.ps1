param(
    [ValidateSet('h264', 'h265')]
    [string]$Profile = 'h264',
    [string]$InputPattern = 'out/cycles/finish/negative/%05d.png',
    [int]$StartNumber = 0,
    [int]$FrameRate = 30,
    [string]$OutputDirectory = 'out/cycles/delivery/sequence'
)

$ErrorActionPreference = 'Stop'
$Ffmpeg = (Get-Command ffmpeg -ErrorAction Stop).Source
$Ffprobe = (Get-Command ffprobe -ErrorAction Stop).Source
$Root = Split-Path -Parent $PSScriptRoot
$InputPath = Join-Path $Root $InputPattern
$OutputPath = Join-Path $Root $OutputDirectory

if (-not (Test-Path -LiteralPath ($InputPath -replace '%05d', ('{0:00000}' -f $StartNumber)))) {
    throw "Input sequence does not start at $StartNumber. Expected $InputPath"
}
New-Item -ItemType Directory -Path $OutputPath -Force | Out-Null

function Invoke-SequenceEncoder([string]$Kind, [string]$Destination) {
    $common = @(
        '-hide_banner', '-loglevel', 'warning', '-y',
        '-framerate', $FrameRate, '-start_number', $StartNumber,
        '-i', $InputPath, '-an',
        '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-colorspace', 'bt709'
    )
    if ($Kind -eq 'h264') {
        $arguments = $common + @(
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '10',
            '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level:v', '4.2',
            '-movflags', '+faststart', $Destination
        )
    } else {
        $arguments = $common + @(
            '-c:v', 'libx265', '-preset', 'slow', '-crf', '12',
            '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1',
            '-movflags', '+faststart', $Destination
        )
    }
    Write-Host "Encoding $Kind to $Destination"
    & $Ffmpeg @arguments
    if ($LASTEXITCODE -ne 0) { throw "FFmpeg failed for $Kind with exit code $LASTEXITCODE" }
    & $Ffprobe '-v', 'error', '-show_entries', 'stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_frames:format=duration,size', '-of', 'json', $Destination
}

if ($Profile -eq 'h264') {
    Invoke-SequenceEncoder 'h264' (Join-Path $OutputPath 'Rainbow_Factory_NegativeSequence_H264_CRF10_1080p30.mp4')
} else {
    Invoke-SequenceEncoder 'h265' (Join-Path $OutputPath 'Rainbow_Factory_NegativeSequence_H265_CRF12_1080p30.mp4')
}
