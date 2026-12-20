use crate::db::Database;
use crate::error::{AppError, Result};
use crate::models::*;
use blake3;
use chrono::{DateTime, Utc};
use ignore::WalkBuilder;
use image::GenericImageView;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::{Mutex, RwLock, mpsc};
use tokio::task::JoinHandle;
use tracing::{debug, error, info, warn};
use uuid::Uuid;
use walkdir::WalkDir;

#[derive(Clone)]
pub struct Scanner {
    app_handle: AppHandle,
    db: Arc<Database>,
    state: Arc<RwLock<ScannerState>>,
    scan_handle: Arc<Mutex<Option<JoinHandle<()>>>>,
    progress_tx: Arc<Mutex<Option<mpsc::UnboundedSender<ScanProgress>>>>,
}

#[derive(Debug, Clone, Default)]
struct ScannerState {
    is_scanning: bool,
    is_paused: bool,
    current_scan_id: Option<Uuid>,
    current_drive_id: Option<Uuid>,
    current_path: String,
    files_processed: i64,
    files_total: i64,
    current_file: Option<String>,
    errors: i64,
    started_at: Option<DateTime<Utc>>,
}

impl Scanner {
    pub fn new(app_handle: AppHandle) -> Self {
        let db = app_handle.state::<Arc<Database>>().inner().clone();

        Self {
            app_handle,
            db,
            state: Arc::new(RwLock::new(ScannerState::default())),
            scan_handle: Arc::new(Mutex::new(None)),
            progress_tx: Arc::new(Mutex::new(None)),
        }
    }

    pub async fn start_scan(&self, drive_id: Option<Uuid>, path_id: Option<Uuid>) -> Result<()> {
        let mut state = self.state.write().await;

        if state.is_scanning {
            return Err(AppError::Scanner("Scan already in progress".to_string()));
        }

        let scan_id = Uuid::new_v4();
        state.is_scanning = true;
        state.is_paused = false;
        state.current_scan_id = Some(scan_id);
        state.current_drive_id = drive_id;
        state.files_processed = 0;
        state.files_total = 0;
        state.errors = 0;
        state.started_at = Some(Utc::now());

        drop(state);

        // Create progress channel
        let (tx, mut rx) = mpsc::unbounded_channel::<ScanProgress>();
        *self.progress_tx.lock().await = Some(tx);

        // Emit progress events
        let app_handle = self.app_handle.clone();
        tokio::spawn(async move {
            while let Some(progress) = rx.recv().await {
                let _ = app_handle.emit("scan-progress", &progress);
            }
        });

        // Start scan task
        let scanner = self.clone();
        let handle = tokio::spawn(async move {
            if let Err(e) = scanner.run_scan(drive_id, path_id).await {
                error!("Scan failed: {}", e);
                let _ = scanner.app_handle.emit("scan-error", e.to_string());
            }

            // Update state
            let mut state = scanner.state.write().await;
            state.is_scanning = false;
            state.current_scan_id = None;
            drop(state);

            let _ = scanner.app_handle.emit("scan-completed", ());
        });

        *self.scan_handle.lock().await = Some(handle);

        Ok(())
    }

    pub async fn stop_scan(&self) -> Result<()> {
        let mut state = self.state.write().await;
        state.is_scanning = false;
        drop(state);

        if let Some(handle) = self.scan_handle.lock().await.take() {
            handle.abort();
        }

        Ok(())
    }

    pub async fn pause_scan(&self) -> Result<()> {
        let mut state = self.state.write().await;
        state.is_paused = true;
        Ok(())
    }

    pub async fn resume_scan(&self) -> Result<()> {
        let mut state = self.state.write().await;
        state.is_paused = false;
        Ok(())
    }

    pub async fn get_status(&self) -> Result<ScanProgress> {
        let state = self.state.read().await;

        Ok(ScanProgress {
            scan_id: state.current_scan_id.unwrap_or_default(),
            drive_id: state.current_drive_id.unwrap_or_default(),
            path: state.current_path.clone(),
            files_processed: state.files_processed,
            files_total: state.files_total,
            current_file: state.current_file.clone(),
            status: if state.is_scanning {
                if state.is_paused {
                    ScanStatus::Paused
                } else {
                    ScanStatus::Scanning
                }
            } else {
                ScanStatus::Idle
            },
            errors: state.errors,
            started_at: state.started_at.unwrap_or_else(Utc::now),
            estimated_remaining: if state.files_processed > 0
                && state.files_total > state.files_processed
            {
                let elapsed =
                    Utc::now().signed_duration_since(state.started_at.unwrap_or_else(Utc::now));
                let rate = state.files_processed as f64 / elapsed.num_seconds() as f64;
                if rate > 0.0 {
                    Some(((state.files_total - state.files_processed) as f64 / rate) as i64)
                } else {
                    None
                }
            } else {
                None
            },
        })
    }

    async fn run_scan(&self, drive_id: Option<Uuid>, path_id: Option<Uuid>) -> Result<()> {
        let scan_id = {
            let state = self.state.read().await;
            state.current_scan_id.unwrap()
        };

        // Get drives to scan
        let drives = if let Some(did) = drive_id {
            vec![
                self.db
                    .get_drive(did)
                    .await?
                    .ok_or_else(|| AppError::NotFound("Drive not found".to_string()))?,
            ]
        } else {
            self.db
                .get_drives()
                .await?
                .into_iter()
                .filter(|d| d.is_indexed)
                .collect()
        };

        for drive in drives {
            if !self.is_scanning().await {
                break;
            }

            // Update drive scan status
            let mut updated_drive = drive.clone();
            updated_drive.scan_status = ScanStatus::Scanning;
            updated_drive.last_scanned = Some(Utc::now());
            self.db.upsert_drive(&updated_drive).await?;

            // Get scan paths for this drive
            let scan_paths = if let Some(pid) = path_id {
                vec![
                    self.db
                        .get_scan_paths(Some(drive.id))
                        .await?
                        .into_iter()
                        .find(|p| p.id == pid)
                        .ok_or_else(|| AppError::NotFound("Scan path not found".to_string()))?,
                ]
            } else {
                self.db
                    .get_scan_paths(Some(drive.id))
                    .await?
                    .into_iter()
                    .filter(|p| !p.is_excluded)
                    .collect()
            };

            for scan_path in scan_paths {
                if !self.is_scanning().await {
                    break;
                }

                // Wait if paused
                while self.is_paused().await {
                    tokio::time::sleep(Duration::from_millis(100)).await;
                    if !self.is_scanning().await {
                        break;
                    }
                }

                if !self.is_scanning().await {
                    break;
                }

                // Scan the path
                self.scan_path(scan_id, &drive, &scan_path).await?;
            }

            // Update drive status
            let mut updated_drive = drive;
            updated_drive.scan_status = ScanStatus::Completed;
            updated_drive.last_scanned = Some(Utc::now());
            self.db.upsert_drive(&updated_drive).await?;
        }

        Ok(())
    }

    async fn scan_path(&self, scan_id: Uuid, drive: &Drive, scan_path: &ScanPath) -> Result<()> {
        let path = Path::new(&scan_path.path);

        if !path.exists() {
            warn!("Scan path does not exist: {}", scan_path.path);
            return Ok(());
        }

        // Count files first for progress
        let mut file_count = 0;
        let mut entries = Vec::new();

        let walker = WalkBuilder::new(path)
            .max_depth(if scan_path.is_recursive {
                None
            } else {
                Some(1)
            })
            .hidden(false)
            .git_ignore(false)
            .build();

        for entry in walker {
            if !self.is_scanning().await {
                return Ok(());
            }

            let entry = entry?;
            let path = entry.path();

            if path.is_file() && Self::is_supported_media(path) {
                file_count += 1;
                entries.push(path.to_path_buf());
            }
        }

        // Update total count
        {
            let mut state = self.state.write().await;
            state.files_total += file_count;
            state.current_path = scan_path.path.clone();
        }

        // Process files
        for file_path in entries {
            if !self.is_scanning().await {
                break;
            }

            // Wait if paused
            while self.is_paused().await {
                tokio::time::sleep(Duration::from_millis(100)).await;
                if !self.is_scanning().await {
                    break;
                }
            }

            if !self.is_scanning().await {
                break;
            }

            // Update progress
            {
                let mut state = self.state.write().await;
                state.files_processed += 1;
                state.current_file = Some(file_path.to_string_lossy().to_string());
                let progress = ScanProgress {
                    scan_id,
                    drive_id: drive.id,
                    path: scan_path.path.clone(),
                    files_processed: state.files_processed,
                    files_total: state.files_total,
                    current_file: state.current_file.clone(),
                    status: ScanStatus::Scanning,
                    errors: state.errors,
                    started_at: state.started_at.unwrap_or_else(Utc::now),
                    estimated_remaining: None,
                };
                if let Some(tx) = self.progress_tx.lock().await.as_ref() {
                    let _ = tx.send(progress);
                }
            }

            // Process the file
            if let Err(e) = self
                .process_file(scan_id, drive, &scan_path, &file_path)
                .await
            {
                error!("Error processing file {}: {}", file_path.display(), e);
                let mut state = self.state.write().await;
                state.errors += 1;
            }
        }

        Ok(())
    }

    async fn process_file(
        &self,
        scan_id: Uuid,
        drive: &Drive,
        scan_path: &ScanPath,
        file_path: &Path,
    ) -> Result<()> {
        let metadata = std::fs::metadata(file_path)?;
        let file_size = metadata.len() as i64;
        let modified_at = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| DateTime::from_timestamp(d.as_secs() as i64, 0));

        // Compute hashes
        let hash = Self::compute_blake3_hash(file_path)?;
        let perceptual_hash = Self::compute_perceptual_hash(file_path).ok();

        // Get relative path
        let relative_path = file_path
            .strip_prefix(&scan_path.path)
            .unwrap_or(file_path)
            .to_string_lossy()
            .to_string();

        // Determine media type
        let media_type = Self::determine_media_type(file_path);
        let mime_type = Self::get_mime_type(file_path);

        // Check if file already exists in database
        let existing = sqlx::query_scalar::<_, String>(
            "SELECT id FROM media_items WHERE hash = ? AND drive_id = ?",
        )
        .bind(&hash)
        .bind(drive.id.to_string())
        .fetch_optional(self.db.pool())
        .await?;

        let media_id = if let Some(id_str) = existing {
            Uuid::parse_str(&id_str)?
        } else {
            Uuid::new_v4()
        };

        // Extract basic metadata
        let (width, height, duration, frame_rate, taken_at) =
            Self::extract_basic_metadata(file_path, media_type).await?;

        // Create media item
        let media_item = MediaItem {
            id: media_id,
            file_path: file_path.to_string_lossy().to_string(),
            file_name: file_path.file_name().unwrap().to_string_lossy().to_string(),
            file_extension: file_path
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase(),
            file_size,
            mime_type,
            media_type,
            drive_id: drive.id,
            relative_path,
            hash: Some(hash),
            perceptual_hash,
            width,
            height,
            duration,
            frame_rate,
            created_at: metadata
                .created()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| DateTime::from_timestamp(d.as_secs() as i64, 0))
                .unwrap_or_else(Utc::now),
            updated_at: Utc::now(),
            indexed_at: Utc::now(),
            taken_at,
            modified_at,
            is_favorite: false,
            is_hidden: false,
            rating: 0,
            orientation: None,
            camera_make: None,
            camera_model: None,
            lens_model: None,
            focal_length: None,
            aperture: None,
            iso: None,
            exposure_time: None,
            gps_latitude: None,
            gps_longitude: None,
            gps_altitude: None,
            color_space: None,
            software: None,
            artist: None,
            copyright: None,
            thumbnail_path: None,
            preview_path: None,
            is_offline: false,
            duplicate_group_id: None,
        };

        // Upsert to database
        self.db.upsert_media_item(&media_item).await?;

        Ok(())
    }

    fn is_supported_media(path: &Path) -> bool {
        if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            let ext = ext.to_lowercase();
            matches!(
                ext.as_str(),
                // Images
                "jpg" | "jpeg" | "png" | "heic" | "heif" | "tiff" | "tif" |
                "webp" | "bmp" | "gif" | "avif" | "jxl" | "raw" | "cr2" |
                "cr3" | "nef" | "nrw" | "arw" | "rw2" | "orf" | "raf" |
                "dng" | "pef" | "srw" | "x3f" | "3fr" | "fff" | "dcr" |
                "kdc" | "mdc" | "mef" | "mos" | "mrw" | "raw" | "rwl" |
                "rwz" | "sr2" | "bay" | "cap" | "cxi" | "drf" | "eip" |
                "erf" | "fff" | "gpr" | "iiq" | "k25" | "kdc" | "mdc" |
                // Videos
                "mp4" | "mov" | "avi" | "mkv" | "m4v" | "webm" | "flv" |
                "wmv" | "mts" | "m2ts" | "ts" | "vob" | "ogv" | "3gp" |
                "3g2" | "mxf" | "r3d" | "braw" | "cine" | "rm" | "rmvb" |
                "divx" | "asf" | "amv" | "mjpeg" | "f4v" | "f4p" | "f4a" |
                "f4b" | "mod" | "tod" | "dv" | "dvr-ms" | "wtv" | "wtv"
            )
        } else {
            false
        }
    }

    fn determine_media_type(path: &Path) -> MediaType {
        if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            let ext = ext.to_lowercase();
            if matches!(
                ext.as_str(),
                "jpg"
                    | "jpeg"
                    | "png"
                    | "heic"
                    | "heif"
                    | "tiff"
                    | "tif"
                    | "webp"
                    | "bmp"
                    | "gif"
                    | "avif"
                    | "jxl"
                    | "raw"
                    | "cr2"
                    | "cr3"
                    | "nef"
                    | "nrw"
                    | "arw"
                    | "rw2"
                    | "orf"
                    | "raf"
                    | "dng"
                    | "pef"
                    | "srw"
                    | "x3f"
                    | "3fr"
                    | "fff"
                    | "dcr"
                    | "kdc"
                    | "mdc"
                    | "mef"
                    | "mos"
                    | "mrw"
                    | "raw"
                    | "rwl"
                    | "rwz"
                    | "sr2"
                    | "bay"
                    | "cap"
                    | "cxi"
                    | "drf"
                    | "eip"
                    | "erf"
                    | "fff"
                    | "gpr"
                    | "iiq"
                    | "k25"
                    | "kdc"
                    | "mdc"
            ) {
                MediaType::Image
            } else if matches!(
                ext.as_str(),
                "mp4"
                    | "mov"
                    | "avi"
                    | "mkv"
                    | "m4v"
                    | "webm"
                    | "flv"
                    | "wmv"
                    | "mts"
                    | "m2ts"
                    | "ts"
                    | "vob"
                    | "ogv"
                    | "3gp"
                    | "3g2"
                    | "mxf"
                    | "r3d"
                    | "braw"
                    | "cine"
                    | "rm"
                    | "rmvb"
                    | "divx"
                    | "asf"
                    | "amv"
                    | "mjpeg"
                    | "f4v"
                    | "f4p"
                    | "f4a"
                    | "f4b"
                    | "mod"
                    | "tod"
                    | "dv"
                    | "dvr-ms"
                    | "wtv"
            ) {
                MediaType::Video
            } else {
                MediaType::Unknown
            }
        } else {
            MediaType::Unknown
        }
    }

    fn get_mime_type(path: &Path) -> String {
        if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            match ext.to_lowercase().as_str() {
                "jpg" | "jpeg" => "image/jpeg",
                "png" => "image/png",
                "heic" | "heif" => "image/heic",
                "tiff" | "tif" => "image/tiff",
                "webp" => "image/webp",
                "bmp" => "image/bmp",
                "gif" => "image/gif",
                "avif" => "image/avif",
                "mp4" => "video/mp4",
                "mov" => "video/quicktime",
                "avi" => "video/x-msvideo",
                "mkv" => "video/x-matroska",
                "webm" => "video/webm",
                _ => "application/octet-stream",
            }
            .to_string()
        } else {
            "application/octet-stream".to_string()
        }
    }

    fn compute_blake3_hash(path: &Path) -> Result<String> {
        let mut hasher = blake3::Hasher::new();
        let mut file = std::fs::File::open(path)?;
        std::io::copy(&mut file, &mut hasher)?;
        Ok(hasher.finalize().to_hex().to_string())
    }

    fn compute_perceptual_hash(path: &Path) -> Result<String> {
        use image::GenericImageView;
        let img = image::open(path)?;
        let resized = img.resize_exact(32, 32, image::imageops::FilterType::Lanczos3);
        let gray = resized.grayscale();

        let mut sum = 0u64;
        let mut count = 0;

        for pixel in gray.pixels() {
            sum += pixel.0[0] as u64;
            count += 1;
        }

        let avg = sum / count;

        let mut hash = 0u64;
        for (i, pixel) in gray.pixels().enumerate() {
            if pixel.0[0] as u64 > avg {
                hash |= 1u64 << (63 - i);
            }
        }

        Ok(format!("{:016x}", hash))
    }

    async fn extract_basic_metadata(
        path: &Path,
        media_type: MediaType,
    ) -> Result<(
        Option<i32>,
        Option<i32>,
        Option<f64>,
        Option<f64>,
        Option<DateTime<Utc>>,
    )> {
        match media_type {
            MediaType::Image => {
                let img = image::open(path)?;
                let (width, height) = img.dimensions();

                // Try to get date from EXIF
                let taken_at = Self::extract_exif_date(path).await?;

                Ok((
                    Some(width as i32),
                    Some(height as i32),
                    None,
                    None,
                    taken_at,
                ))
            }
            MediaType::Video => {
                // Use ffprobe for video metadata
                let ffprobe_path = Self::get_ffprobe_path();
                let output = std::process::Command::new(&ffprobe_path)
                    .args([
                        "-v",
                        "quiet",
                        "-print_format",
                        "json",
                        "-show_streams",
                        "-select_streams",
                        "v:0",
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

    async fn extract_exif_date(path: &Path) -> Result<Option<DateTime<Utc>>> {
        // Use exiftool if available, otherwise try built-in EXIF parsing
        let exiftool_path = Self::get_exiftool_path();
        if exiftool_path != "exiftool"
            || std::process::Command::new("exiftool")
                .arg("-ver")
                .output()
                .is_ok()
        {
            if let Ok(output) = std::process::Command::new(&exiftool_path)
                .args([
                    "-DateTimeOriginal",
                    "-CreateDate",
                    "-ModifyDate",
                    "-json",
                    path.to_str().unwrap(),
                ])
                .output()
            {
                if output.status.success() {
                    let info: serde_json::Value = serde_json::from_slice(&output.stdout)?;
                    if let Some(arr) = info.as_array() {
                        for item in arr {
                            for field in ["DateTimeOriginal", "CreateDate", "ModifyDate"] {
                                if let Some(date_str) = item[field].as_str() {
                                    // Parse EXIF date format: "2023:12:25 10:30:45"
                                    if let Ok(dt) = chrono::NaiveDateTime::parse_from_str(
                                        date_str,
                                        "%Y:%m:%d %H:%M:%S",
                                    ) {
                                        return Ok(Some(DateTime::from_naive_utc_and_offset(
                                            dt, Utc,
                                        )));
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
    }

    pub async fn is_scanning(&self) -> bool {
        self.state.read().await.is_scanning
    }

    pub async fn is_paused(&self) -> bool {
        self.state.read().await.is_paused
    }

    pub async fn find_duplicates(
        &self,
        duplicate_type: DuplicateType,
        threshold: f32,
    ) -> Result<Vec<DuplicateGroup>> {
        // TODO: Implement duplicate detection
        // This would compare perceptual hashes and find similar images
        Ok(Vec::new())
    }
}
