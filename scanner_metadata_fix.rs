    async fn extract_basic_metadata(
        path: &Path,
        media_type: MediaType,
    ) -> Result<(Option<i32>, Option<i32>, Option<f64>, Option<f64>, Option<DateTime<Utc>>)> {
        match media_type {
            MediaType::Image => {
                let img = image::open(path)?;
                let (width, height) = img.dimensions();

                // Try to get date from EXIF
                let taken_at = Self::extract_exif_date(path).await?;

                Ok((Some(width as i32), Some(height as i32), None, None, taken_at))
            }
            MediaType::Video => {
                // Use ffprobe for video metadata
                let ffprobe_path = Self::get_ffprobe_path();
                let output = std::process::Command::new(&ffprobe_path)
                    .args([
                        "-v", "quiet",
                        "-print_format", "json",
                        "-show_streams",
                        "-select_streams", "v:0",
                        path.to_str().unwrap(),
                    ])
                    .output()?;

                let info: serde_json::Value = serde_json::from_slice(&output.stdout)?;
                let stream = &info["streams"][0];

                let width = stream["width"].as_i64().map(|w| w as i32);
                let height = stream["height"].as_i64().map(|h| h as i32);
                let duration = stream["duration"].as_str().and_then(|d| d.parse().ok());
                let frame_rate = stream["r_frame_rate"].as_str().and_then(|f| {
                    let parts: Vec<&str> = f.split('/').collect();
                    if parts.len() == 2 {
                        let num: f64 = parts[0].parse().ok()?;
                        let den: f64 = parts[1].parse().ok()?;
                        if den != 0.0 { Some(num / den) } else { None }
                    } else {
                        None
                    }
                });

                Ok((width, height, duration, frame_rate, None))
            }
            _ => Ok((None, None, None, None, None)),
        }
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

    async fn extract_exif_date(path: &Path) -> Result<Option<DateTime<Utc>>> {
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
    }
