$path = 'C:\Users\ashif\Desktop\PhotoVault\photoverse-ai\src-tauri\src\metadata.rs'
$content = Get-Content $path -Raw

# Replace the ffprobe command in metadata.rs
$old1 = '            if let Ok(output) = tokio::process::Command::new("ffprobe")'
$new1 = '            let ffprobe_path = crate::scanner::Scanner::get_ffprobe_path();
            if let Ok(output) = tokio::process::Command::new(&ffprobe_path)'

$content = $content -replace [regex]::Escape($old1), $new1

# Replace the exiftool_path default to use the scanner function
$old2 = '        exiftool_path: "exiftool".to_string(),'
$new2 = '        exiftool_path: crate::scanner::Scanner::get_exiftool_path(),'

$content = $content -replace [regex]::Escape($old2), $new2

Set-Content -Path $path -Value $content -Encoding UTF8
Write-Host 'Done metadata.rs!'
