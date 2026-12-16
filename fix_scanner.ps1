$path = "C:\Users\ashif\Desktop\PhotoVault\photoverse-ai\src-tauri\src\scanner.rs"
$content = Get-Content $path -Raw

# Replace the ffprobe command in extract_basic_metadata
$old1 = '            MediaType::Video => {
                // Use ffprobe for video metadata
                let output = std::process::Command::new("ffprobe")'
$new1 = '            MediaType::Video => {
                // Use ffprobe for video metadata
                let ffprobe_path = Self::get_ffprobe_path();
                let output = std::process::Command::new(&ffprobe_path)'

$content = $content -replace [regex]::Escape($old1), $new1

# Replace the extract_exif_date function
$old2 = '    async fn extract_exif_date(path: &Path) -> Result<Option<DateTime<Utc>>> {
        // Use exiftool if available, otherwise try built-in EXIF parsing
        if let Ok(output) = std::process::Command::new("exiftool")
            .args(["-DateTimeOriginal", "-CreateDate", "-ModifyDate", "-json", path.to_str().unwrap()])
            .output()
        {
            if output.status.success() {
                let info: serde_json::Value = serde_json::from_slice(&output.stdout)?;
                if let Some(arr) = info.as_array() {
                    for item in arr {
                        for field in ["DateTimeOriginal", "CreateDate", "ModifyDate"] {
                            if let Some(date_str) = item[field].as_str() {
                                // Parse EXIF date format: "2023:12:25 10:30:45"
                                if let Ok(dt) = chrono::NaiveDateTime::parse_from_str(date_str, "%Y:%m:%d %H:%M:%S") {
                                    return Ok(Some(DateTime::from_naive_utc_and_offset(dt, Utc)));
                                }
                            }
                        }
                    }
                }
            }
        }
        Ok(None)
    }'

$new2 = '    async fn extract_exif_date(path: &Path) -> Result<Option<DateTime<Utc>>> {
        // Use exiftool if available, otherwise try built-in EXIF parsing
        let exiftool_path = Self::get_exiftool_path();
        if exiftool_path != "exiftool" || std::process::Command::new("exiftool").arg("-ver").output().is_ok() {
            if let Ok(output) = std::process::Command::new(&exiftool_path)
                .args(["-DateTimeOriginal", "-CreateDate", "-ModifyDate", "-json", path.to_str().unwrap()])
                .output()
            {
                if output.status.success() {
                    let info: serde_json::Value = serde_json::from_slice(&output.stdout)?;
                    if let Some(arr) = info.as_array() {
                        for item in arr {
                            for field in ["DateTimeOriginal", "CreateDate", "ModifyDate"] {
                                if let Some(date_str) = item[field].as_str() {
                                    // Parse EXIF date format: "2023:12:25 10:30:45"
                                    if let Ok(dt) = chrono::NaiveDateTime::parse_from_str(date_str, "%Y:%m:%d %H:%M:%S") {
                                        return Ok(Some(DateTime::from_naive_utc_and_offset(dt, Utc)));
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        Ok(None)
    }

    fn get_ffprobe_path() -> String {
        // Check for FFmpeg in common Windows locations
        let possible_paths = [
            r"C:\Users\ashif\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffprobe.exe",
            r"C:\ffmpeg\bin\ffprobe.exe",
            r"C:\Program Files\ffmpeg\bin\ffprobe.exe",
            "ffprobe", // fallback to PATH
        ];
        
        for path in &possible_paths {
            if std::path::Path::new(path).exists() {
                return path.to_string();
            }
        }
        "ffprobe".to_string() // fallback
    }

    fn get_ffmpeg_path() -> String {
        let possible_paths = [
            r"C:\Users\ashif\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe",
            r"C:\ffmpeg\bin\ffmpeg.exe",
            r"C:\Program Files\ffmpeg\bin\ffmpeg.exe",
            "ffmpeg", // fallback to PATH
        ];
        
        for path in &possible_paths {
            if std::path::Path::new(path).exists() {
                return path.to_string();
            }
        }
        "ffmpeg".to_string() // fallback
    }

    fn get_exiftool_path() -> String {
        let possible_paths = [
            r"C:\Program Files\exiftool\exiftool.exe",
            r"C:\exiftool\exiftool.exe",
            r"C:\tools\exiftool\exiftool.exe",
            "exiftool", // fallback to PATH
        ];
        
        for path in &possible_paths {
            if std::path::Path::new(path).exists() {
                return path.to_string();
            }
        }
        "exiftool".to_string() // fallback
    }'

$content = $content -replace [regex]::Escape($old2), $new2

Set-Content -Path $path -Value $content -Encoding UTF8
Write-Host "Done!"
