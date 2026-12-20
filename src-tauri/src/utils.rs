use crate::error::{AppError, Result};
use base64::{Engine as _, engine::general_purpose};
use chrono::{DateTime, TimeZone, Utc};
use image::{DynamicImage, GenericImageView, ImageFormat};
use std::io::Cursor;
use std::path::Path;
use tracing::{debug, error, info, warn};
use uuid::Uuid;

pub fn generate_uuid() -> Uuid {
    Uuid::new_v4()
}

pub fn now() -> DateTime<Utc> {
    Utc::now()
}

pub fn parse_datetime(s: &str) -> Result<DateTime<Utc>> {
    // Try multiple formats
    let formats = [
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M:%SZ",
        "%Y-%m-%dT%H:%M:%S%.fZ",
        "%Y:%m:%d %H:%M:%S",
        "%Y/%m/%d %H:%M:%S",
    ];

    for format in formats {
        if let Ok(dt) = chrono::NaiveDateTime::parse_from_str(s, format) {
            return Ok(DateTime::from_naive_utc_and_offset(dt, Utc));
        }
    }

    // Try RFC3339
    if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
        return Ok(dt.with_timezone(&Utc));
    }

    Err(AppError::Validation(format!(
        "Invalid datetime format: {}",
        s
    )))
}

pub fn format_file_size(bytes: i64) -> String {
    const UNITS: &[&str] = &["B", "KB", "MB", "GB", "TB"];
    let mut size = bytes as f64;
    let mut unit_index = 0;

    while size >= 1024.0 && unit_index < UNITS.len() - 1 {
        size /= 1024.0;
        unit_index += 1;
    }

    if unit_index == 0 {
        format!("{} {}", bytes, UNITS[unit_index])
    } else {
        format!("{:.1} {}", size, UNITS[unit_index])
    }
}

pub fn format_duration(seconds: f64) -> String {
    let hours = (seconds / 3600.0).floor() as i64;
    let minutes = ((seconds % 3600.0) / 60.0).floor() as i64;
    let secs = (seconds % 60.0).floor() as i64;

    if hours > 0 {
        format!("{}:{:02}:{:02}", hours, minutes, secs)
    } else {
        format!("{:02}:{:02}", minutes, secs)
    }
}

pub fn get_file_extension(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase()
}

pub fn is_image_file(path: &Path) -> bool {
    let ext = get_file_extension(path);
    matches!(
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
            | "rwl"
            | "rwz"
            | "sr2"
            | "bay"
            | "cap"
            | "cxi"
            | "drf"
            | "eip"
            | "erf"
            | "gpr"
            | "iiq"
            | "k25"
    )
}

pub fn is_video_file(path: &Path) -> bool {
    let ext = get_file_extension(path);
    matches!(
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
    )
}

pub fn is_raw_file(path: &Path) -> bool {
    let ext = get_file_extension(path);
    matches!(
        ext.as_str(),
        "raw"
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
            | "rwl"
            | "rwz"
            | "sr2"
            | "bay"
            | "cap"
            | "cxi"
            | "drf"
            | "eip"
            | "erf"
            | "gpr"
            | "iiq"
            | "k25"
    )
}

pub fn sanitize_filename(name: &str) -> String {
    name.chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect()
}

pub fn truncate_string(s: &str, max_len: usize) -> String {
    if s.len() <= max_len {
        s.to_string()
    } else {
        format!("{}...", &s[..max_len.saturating_sub(3)])
    }
}

pub fn image_to_base64(image: &DynamicImage, format: ImageFormat) -> Result<String> {
    let mut buffer = Cursor::new(Vec::new());
    image.write_to(&mut buffer, format)?;
    let encoded = general_purpose::STANDARD.encode(buffer.get_ref());
    Ok(format!(
        "data:{};base64,{}",
        format.to_mime_type().unwrap_or("image/jpeg"),
        encoded
    ))
}

pub fn base64_to_image(data: &str) -> Result<DynamicImage> {
    // Remove data URL prefix if present
    let base64_data = if let Some(idx) = data.find(',') {
        &data[idx + 1..]
    } else {
        data
    };

    let decoded = general_purpose::STANDARD.decode(base64_data)?;
    let image = image::load_from_memory(&decoded)?;
    Ok(image)
}

pub fn create_thumbnail(image: &DynamicImage, max_size: u32) -> DynamicImage {
    image.thumbnail(max_size, max_size)
}

pub fn calculate_aspect_ratio(width: u32, height: u32) -> (u32, u32) {
    let gcd = gcd(width, height);
    (width / gcd, height / gcd)
}

fn gcd(mut a: u32, mut b: u32) -> u32 {
    while b != 0 {
        let temp = b;
        b = a % b;
        a = temp;
    }
    a
}

pub fn get_mime_type_from_extension(ext: &str) -> &'static str {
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
        "m4v" => "video/x-m4v",
        "3gp" => "video/3gpp",
        "3g2" => "video/3gpp2",
        _ => "application/octet-stream",
    }
}

pub fn get_media_type_from_extension(ext: &str) -> crate::models::MediaType {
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
            | "rwl"
            | "rwz"
            | "sr2"
            | "bay"
            | "cap"
            | "cxi"
            | "drf"
            | "eip"
            | "erf"
            | "gpr"
            | "iiq"
            | "k25"
    ) {
        crate::models::MediaType::Image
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
        crate::models::MediaType::Video
    } else {
        crate::models::MediaType::Unknown
    }
}

pub fn human_readable_date(dt: DateTime<Utc>) -> String {
    let now = Utc::now();
    let diff = now.signed_duration_since(dt);

    if diff.num_seconds() < 60 {
        "just now".to_string()
    } else if diff.num_minutes() < 60 {
        format!("{} minutes ago", diff.num_minutes())
    } else if diff.num_hours() < 24 {
        format!("{} hours ago", diff.num_hours())
    } else if diff.num_days() < 7 {
        format!("{} days ago", diff.num_days())
    } else if diff.num_days() < 30 {
        format!("{} weeks ago", diff.num_days() / 7)
    } else if diff.num_days() < 365 {
        format!("{} months ago", diff.num_days() / 30)
    } else {
        format!("{} years ago", diff.num_days() / 365)
    }
}

pub fn group_by_date_key(dt: DateTime<Utc>) -> String {
    dt.format("%Y-%m-%d").to_string()
}

pub fn get_year_month_key(dt: DateTime<Utc>) -> String {
    dt.format("%Y-%m").to_string()
}

pub fn get_year_key(dt: DateTime<Utc>) -> String {
    dt.format("%Y").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_format_file_size() {
        assert_eq!(format_file_size(500), "500 B");
        assert_eq!(format_file_size(1024), "1.0 KB");
        assert_eq!(format_file_size(1536), "1.5 KB");
        assert_eq!(format_file_size(1048576), "1.0 MB");
        assert_eq!(format_file_size(1073741824), "1.0 GB");
    }

    #[test]
    fn test_format_duration() {
        assert_eq!(format_duration(30.0), "00:30");
        assert_eq!(format_duration(90.0), "01:30");
        assert_eq!(format_duration(3661.0), "1:01:01");
    }

    #[test]
    fn test_is_image_file() {
        assert!(is_image_file(Path::new("test.jpg")));
        assert!(is_image_file(Path::new("test.PNG")));
        assert!(is_image_file(Path::new("test.heic")));
        assert!(!is_image_file(Path::new("test.mp4")));
    }

    #[test]
    fn test_is_video_file() {
        assert!(is_video_file(Path::new("test.mp4")));
        assert!(is_video_file(Path::new("test.MOV")));
        assert!(is_video_file(Path::new("test.mkv")));
        assert!(!is_video_file(Path::new("test.jpg")));
    }

    #[test]
    fn test_sanitize_filename() {
        assert_eq!(sanitize_filename("test/file.jpg"), "test_file.jpg");
        assert_eq!(sanitize_filename("test\\file.jpg"), "test_file.jpg");
        assert_eq!(sanitize_filename("test:file.jpg"), "test_file.jpg");
    }
}
