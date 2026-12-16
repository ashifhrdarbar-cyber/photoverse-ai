$path = 'C:\Users\ashif\Desktop\PhotoVault\photoverse-ai\src-tauri\src\commands.rs'
$content = Get-Content $path -Raw

# Replace ffprobe in get_video_info
$old1 = '    let output = std::process::Command::new("ffprobe")'
$new1 = '    let ffprobe_path = crate::scanner::Scanner::get_ffprobe_path();
    let output = std::process::Command::new(&ffprobe_path)'

$content = $content -replace [regex]::Escape($old1), $new1

# Replace ffmpeg in generate_video_thumbnail
$old2 = '    std::process::Command::new("ffmpeg")'
$new2 = '    let ffmpeg_path = crate::scanner::Scanner::get_ffmpeg_path();
    std::process::Command::new(&ffmpeg_path)'

$content = $content -replace [regex]::Escape($old2), $new2

Set-Content -Path $path -Value $content -Encoding UTF8
Write-Host 'Done commands.rs!'
