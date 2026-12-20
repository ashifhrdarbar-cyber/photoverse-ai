use crate::error::{AppError, Result};
use crate::models::*;
use chrono::{DateTime, Utc};
use serde_json::Value;
use std::path::Path;
use tracing::{debug, error, info, warn};
use uuid::Uuid;

pub struct MetadataExtractor {
    exiftool_path: String,
}

impl MetadataExtractor {
    pub fn new() -> Self {
        Self {
            exiftool_path: crate::scanner::Scanner::get_exiftool_path(),
        }
    }

    pub fn with_exiftool_path(mut self, path: String) -> Self {
        self.exiftool_path = path;
        self
    }

    pub async fn extract(&self, file_path: &str) -> Result<MediaItem> {
        let path = Path::new(file_path);
        let metadata = std::fs::metadata(path)?;
        let file_size = metadata.len() as i64;
        let modified_at = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| DateTime::from_timestamp(d.as_secs() as i64, 0));
        let created_at = metadata
            .created()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| DateTime::from_timestamp(d.as_secs() as i64, 0))
            .unwrap_or_else(Utc::now);

        // Compute hashes
        let hash = Self::compute_blake3_hash(path)?;
        let perceptual_hash = Self::compute_perceptual_hash(path).ok();

        // Determine media type
        let media_type = Self::determine_media_type(path);
        let mime_type = Self::get_mime_type(path);

        // Extract detailed metadata using exiftool
        let exif_data = self.extract_exiftool(path).await?;

        // Extract basic image/video metadata
        let (
            width,
            height,
            duration,
            frame_rate,
            taken_at,
            orientation,
            camera_make,
            camera_model,
            lens_model,
            focal_length,
            aperture,
            iso,
            exposure_time,
            gps_latitude,
            gps_longitude,
            gps_altitude,
            color_space,
            software,
            artist,
            copyright,
        ) = self.parse_exif_data(&exif_data, path, media_type).await?;

        Ok(MediaItem {
            id: Uuid::new_v4(),
            file_path: file_path.to_string(),
            file_name: path.file_name().unwrap().to_string_lossy().to_string(),
            file_extension: path
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_lowercase(),
            file_size,
            mime_type,
            media_type,
            drive_id: Uuid::nil(), // Will be set by scanner
            relative_path: path.to_string_lossy().to_string(),
            hash: Some(hash),
            perceptual_hash,
            width,
            height,
            duration,
            frame_rate,
            created_at,
            updated_at: Utc::now(),
            indexed_at: Utc::now(),
            taken_at: taken_at.or(created_at),
            modified_at,
            is_favorite: false,
            is_hidden: false,
            rating: 0,
            orientation,
            camera_make,
            camera_model,
            lens_model,
            focal_length,
            aperture,
            iso,
            exposure_time,
            gps_latitude,
            gps_longitude,
            gps_altitude,
            color_space,
            software,
            artist,
            copyright,
            thumbnail_path: None,
            preview_path: None,
            is_offline: false,
            duplicate_group_id: None,
        })
    }

    async fn extract_exiftool(&self, path: &Path) -> Result<Value> {
        let output = tokio::process::Command::new(&self.exiftool_path)
            .args([
                "-json",
                "-n", // Numeric output for GPS
                "-G", // Group names
                path.to_str().unwrap(),
            ])
            .output()
            .await?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(AppError::Metadata(format!("exiftool failed: {}", stderr)));
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        let value: Value = serde_json::from_str(&stdout)?;

        Ok(value)
    }

    async fn parse_exif_data(
        &self,
        exif_data: &Value,
        path: &Path,
        media_type: MediaType,
    ) -> Result<(
        Option<i32>,
        Option<i32>,
        Option<f64>,
        Option<f64>,
        Option<DateTime<Utc>>,
        Option<i32>,
        Option<String>,
        Option<String>,
        Option<String>,
        Option<f64>,
        Option<f64>,
        Option<i32>,
        Option<String>,
        Option<f64>,
        Option<f64>,
        Option<f64>,
        Option<String>,
        Option<String>,
        Option<String>,
        Option<String>,
    )> {
        let mut width = None;
        let mut height = None;
        let mut duration = None;
        let mut frame_rate = None;
        let mut taken_at = None;
        let mut orientation = None;
        let mut camera_make = None;
        let mut camera_model = None;
        let mut lens_model = None;
        let mut focal_length = None;
        let mut aperture = None;
        let mut iso = None;
        let mut exposure_time = None;
        let mut gps_latitude = None;
        let mut gps_longitude = None;
        let mut gps_altitude = None;
        let mut color_space = None;
        let mut software = None;
        let mut artist = None;
        let mut copyright = None;

        if let Some(arr) = exif_data.as_array() {
            if let Some(item) = arr.first() {
                // Image dimensions
                if let Some(w) = item["ImageWidth"]
                    .as_i64()
                    .or_else(|| item["Exif:ImageWidth"].as_i64())
                {
                    width = Some(w as i32);
                }
                if let Some(h) = item["ImageHeight"]
                    .as_i64()
                    .or_else(|| item["Exif:ImageHeight"].as_i64())
                {
                    height = Some(h as i32);
                }

                // Orientation
                if let Some(o) = item["Orientation"]
                    .as_i64()
                    .or_else(|| item["Exif:Orientation"].as_i64())
                {
                    orientation = Some(o as i32);
                }

                // Camera info
                camera_make = item["Make"]
                    .as_str()
                    .or_else(|| item["Exif:Make"].as_str())
                    .map(|s| s.to_string());
                camera_model = item["Model"]
                    .as_str()
                    .or_else(|| item["Exif:Model"].as_str())
                    .map(|s| s.to_string());
                lens_model = item["LensModel"]
                    .as_str()
                    .or_else(|| item["Exif:LensModel"].as_str())
                    .map(|s| s.to_string());

                // Focal length
                focal_length = item["FocalLength"]
                    .as_f64()
                    .or_else(|| item["Exif:FocalLength"].as_f64());

                // Aperture
                aperture = item["Aperture"]
                    .as_f64()
                    .or_else(|| item["Exif:Aperture"].as_f64())
                    .or_else(|| {
                        item["FNumber"]
                            .as_f64()
                            .or_else(|| item["Exif:FNumber"].as_f64())
                    });

                // ISO
                iso = item["ISO"]
                    .as_i64()
                    .or_else(|| item["Exif:ISO"].as_i64())
                    .map(|i| i as i32);

                // Exposure time
                exposure_time = item["ExposureTime"]
                    .as_str()
                    .or_else(|| item["Exif:ExposureTime"].as_str())
                    .map(|s| s.to_string());

                // GPS
                gps_latitude = item["GPSLatitude"]
                    .as_f64()
                    .or_else(|| item["Exif:GPSLatitude"].as_f64());
                gps_longitude = item["GPSLongitude"]
                    .as_f64()
                    .or_else(|| item["Exif:GPSLongitude"].as_f64());
                gps_altitude = item["GPSAltitude"]
                    .as_f64()
                    .or_else(|| item["Exif:GPSAltitude"].as_f64());

                // Color space
                color_space = item["ColorSpace"]
                    .as_str()
                    .or_else(|| item["Exif:ColorSpace"].as_str())
                    .map(|s| s.to_string());

                // Software
                software = item["Software"]
                    .as_str()
                    .or_else(|| item["Exif:Software"].as_str())
                    .map(|s| s.to_string());

                // Artist
                artist = item["Artist"]
                    .as_str()
                    .or_else(|| item["Exif:Artist"].as_str())
                    .map(|s| s.to_string());

                // Copyright
                copyright = item["Copyright"]
                    .as_str()
                    .or_else(|| item["Exif:Copyright"].as_str())
                    .map(|s| s.to_string());

                // Date/time
                for field in ["DateTimeOriginal", "CreateDate", "ModifyDate", "DateTime"] {
                    if let Some(date_str) = item[field]
                        .as_str()
                        .or_else(|| item[&format!("Exif:{}", field)].as_str())
                    {
                        if let Ok(dt) = Self::parse_exif_date(date_str) {
                            taken_at = Some(dt);
                            break;
                        }
                    }
                }

                // Video-specific
                if media_type == MediaType::Video {
                    duration = item["Duration"]
                        .as_f64()
                        .or_else(|| item["QuickTime:Duration"].as_f64());
                    frame_rate = item["VideoFrameRate"]
                        .as_f64()
                        .or_else(|| item["QuickTime:VideoFrameRate"].as_f64());
                }
            }
        }

        // Fallback to image crate for images
        if media_type == MediaType::Image && (width.is_none() || height.is_none()) {
            if let Ok(img) = image::open(path) {
                let (w, h) = img.dimensions();
                width = Some(w as i32);
                height = Some(h as i32);
            }
        }

        // Fallback to ffprobe for videos
        if media_type == MediaType::Video
            && (width.is_none() || height.is_none() || duration.is_none())
        {
            let ffprobe_path = crate::scanner::Scanner::get_ffprobe_path();
            if let Ok(output) = tokio::process::Command::new(&ffprobe_path)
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
                .output()
                .await
            {
                if output.status.success() {
                    let info: Value = serde_json::from_slice(&output.stdout)?;
                    if let Some(stream) = info["streams"].get(0) {
                        width = stream["width"].as_i64().map(|w| w as i32).or(width);
                        height = stream["height"].as_i64().map(|h| h as i32).or(height);
                        duration = stream["duration"]
                            .as_str()
                            .and_then(|d| d.parse().ok())
                            .or(duration);
                        frame_rate = stream["r_frame_rate"]
                            .as_str()
                            .and_then(|f| {
                                let parts: Vec<&str> = f.split('/').collect();
                                if parts.len() == 2 {
                                    let num: f64 = parts[0].parse().ok()?;
                                    let den: f64 = parts[1].parse().ok()?;
                                    if den != 0.0 { Some(num / den) } else { None }
                                } else {
                                    None
                                }
                            })
                            .or(frame_rate);
                    }
                }
            }
        }

        Ok((
            width,
            height,
            duration,
            frame_rate,
            taken_at,
            orientation,
            camera_make,
            camera_model,
            lens_model,
            focal_length,
            aperture,
            iso,
            exposure_time,
            gps_latitude,
            gps_longitude,
            gps_altitude,
            color_space,
            software,
            artist,
            copyright,
        ))
    }

    fn parse_exif_date(date_str: &str) -> Result<DateTime<Utc>> {
        // Try multiple EXIF date formats
        let formats = [
            "%Y:%m:%d %H:%M:%S",
            "%Y:%m:%d %H:%M:%S%.f",
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%dT%H:%M:%SZ",
            "%Y-%m-%dT%H:%M:%S%.fZ",
        ];

        for format in formats {
            if let Ok(dt) = chrono::NaiveDateTime::parse_from_str(date_str, format) {
                return Ok(DateTime::from_naive_utc_and_offset(dt, Utc));
            }
        }

        // Try parsing as RFC3339
        if let Ok(dt) = DateTime::parse_from_rfc3339(date_str) {
            return Ok(dt.with_timezone(&Utc));
        }

        Err(AppError::Metadata(format!(
            "Failed to parse date: {}",
            date_str
        )))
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
}
