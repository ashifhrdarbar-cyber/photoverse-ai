-- PhotoVerse AI Initial Database Schema
-- Version: 1.0.0

-- Enable foreign keys
PRAGMA foreign_keys = ON;

-- Media items table
CREATE TABLE media_items (
    id TEXT PRIMARY KEY,
    file_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_extension TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    mime_type TEXT NOT NULL,
    media_type INTEGER NOT NULL DEFAULT 0,
    drive_id TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    hash TEXT,
    perceptual_hash TEXT,
    width INTEGER,
    height INTEGER,
    duration REAL,
    frame_rate REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    indexed_at TEXT NOT NULL,
    taken_at TEXT,
    modified_at TEXT,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    rating INTEGER NOT NULL DEFAULT 0,
    orientation INTEGER,
    camera_make TEXT,
    camera_model TEXT,
    lens_model TEXT,
    focal_length REAL,
    aperture REAL,
    iso INTEGER,
    exposure_time TEXT,
    gps_latitude REAL,
    gps_longitude REAL,
    gps_altitude REAL,
    color_space TEXT,
    software TEXT,
    artist TEXT,
    copyright TEXT,
    thumbnail_path TEXT,
    preview_path TEXT,
    is_offline INTEGER NOT NULL DEFAULT 0,
    duplicate_group_id TEXT,
    FOREIGN KEY (drive_id) REFERENCES drives(id),
    FOREIGN KEY (duplicate_group_id) REFERENCES duplicate_groups(id)
);

CREATE INDEX idx_media_items_drive_id ON media_items(drive_id);
CREATE INDEX idx_media_items_hash ON media_items(hash);
CREATE INDEX idx_media_items_perceptual_hash ON media_items(perceptual_hash);
CREATE INDEX idx_media_items_media_type ON media_items(media_type);
CREATE INDEX idx_media_items_taken_at ON media_items(taken_at);
CREATE INDEX idx_media_items_is_favorite ON media_items(is_favorite);
CREATE INDEX idx_media_items_is_hidden ON media_items(is_hidden);
CREATE INDEX idx_media_items_is_offline ON media_items(is_offline);
CREATE INDEX idx_media_items_camera_make ON media_items(camera_make);
CREATE INDEX idx_media_items_camera_model ON media_items(camera_model);
CREATE INDEX idx_media_items_gps ON media_items(gps_latitude, gps_longitude);
CREATE INDEX idx_media_items_duplicate_group ON media_items(duplicate_group_id);

-- Drives table
CREATE TABLE drives (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mount_point TEXT NOT NULL UNIQUE,
    file_system TEXT,
    total_space INTEGER NOT NULL DEFAULT 0,
    free_space INTEGER NOT NULL DEFAULT 0,
    drive_type INTEGER NOT NULL DEFAULT 0,
    is_removable INTEGER NOT NULL DEFAULT 0,
    is_network INTEGER NOT NULL DEFAULT 0,
    serial_number TEXT,
    volume_label TEXT,
    last_seen TEXT NOT NULL,
    last_scanned TEXT,
    scan_status INTEGER NOT NULL DEFAULT 0,
    media_count INTEGER NOT NULL DEFAULT 0,
    video_count INTEGER NOT NULL DEFAULT 0,
    is_indexed INTEGER NOT NULL DEFAULT 0,
    excluded_paths TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX idx_drives_mount_point ON drives(mount_point);
CREATE INDEX idx_drives_scan_status ON drives(scan_status);

-- Scan paths table
CREATE TABLE scan_paths (
    id TEXT PRIMARY KEY,
    drive_id TEXT NOT NULL,
    path TEXT NOT NULL,
    is_recursive INTEGER NOT NULL DEFAULT 1,
    is_excluded INTEGER NOT NULL DEFAULT 0,
    last_scanned TEXT,
    file_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (drive_id) REFERENCES drives(id) ON DELETE CASCADE
);

CREATE INDEX idx_scan_paths_drive_id ON scan_paths(drive_id);
CREATE INDEX idx_scan_paths_path ON scan_paths(path);

-- Albums table
CREATE TABLE albums (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    cover_media_id TEXT,
    album_type INTEGER NOT NULL DEFAULT 0,
    smart_criteria TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    created_by TEXT,
    FOREIGN KEY (cover_media_id) REFERENCES media_items(id)
);

CREATE INDEX idx_albums_type ON albums(album_type);
CREATE INDEX idx_albums_is_system ON albums(is_system);
CREATE INDEX idx_albums_sort_order ON albums(sort_order);

-- Album media junction table
CREATE TABLE album_media (
    id TEXT PRIMARY KEY,
    album_id TEXT NOT NULL,
    media_id TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    added_at TEXT NOT NULL,
    FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE,
    FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE,
    UNIQUE(album_id, media_id)
);

CREATE INDEX idx_album_media_album_id ON album_media(album_id);
CREATE INDEX idx_album_media_media_id ON album_media(media_id);
CREATE INDEX idx_album_media_position ON album_media(album_id, position);

-- People table
CREATE TABLE people (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    display_name TEXT,
    alias TEXT,
    birth_date TEXT,
    profile_face_id TEXT,
    face_count INTEGER NOT NULL DEFAULT 0,
    media_count INTEGER NOT NULL DEFAULT 0,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    group_id TEXT,
    color TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_face_id) REFERENCES faces(id),
    FOREIGN KEY (group_id) REFERENCES people_groups(id)
);

CREATE INDEX idx_people_name ON people(name);
CREATE INDEX idx_people_group_id ON people(group_id);

-- People groups table
CREATE TABLE people_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    color TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Faces table
CREATE TABLE faces (
    id TEXT PRIMARY KEY,
    person_id TEXT,
    media_id TEXT NOT NULL,
    embedding TEXT NOT NULL DEFAULT '[]',
    bounding_box TEXT NOT NULL,
    confidence REAL NOT NULL DEFAULT 0.0,
    quality_score REAL NOT NULL DEFAULT 0.0,
    landmarks TEXT,
    pose TEXT,
    age_estimate INTEGER,
    gender_estimate TEXT,
    emotion TEXT,
    is_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL,
    FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE
);

CREATE INDEX idx_faces_person_id ON faces(person_id);
CREATE INDEX idx_faces_media_id ON faces(media_id);
CREATE INDEX idx_faces_confidence ON faces(confidence);

-- Categories table
CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    parent_id TEXT,
    category_type INTEGER NOT NULL DEFAULT 0,
    icon TEXT,
    color TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (parent_id) REFERENCES categories(id)
);

CREATE INDEX idx_categories_type ON categories(category_type);
CREATE INDEX idx_categories_parent_id ON categories(parent_id);
CREATE INDEX idx_categories_is_system ON categories(is_system);

-- Media categories junction table
CREATE TABLE media_categories (
    id TEXT PRIMARY KEY,
    media_id TEXT NOT NULL,
    category_id TEXT NOT NULL,
    confidence REAL NOT NULL DEFAULT 1.0,
    source INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    UNIQUE(media_id, category_id)
);

CREATE INDEX idx_media_categories_media_id ON media_categories(media_id);
CREATE INDEX idx_media_categories_category_id ON media_categories(category_id);

-- Tags table
CREATE TABLE tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    color TEXT,
    usage_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX idx_tags_name ON tags(name);
CREATE INDEX idx_tags_usage_count ON tags(usage_count DESC);

-- Media tags junction table
CREATE TABLE media_tags (
    id TEXT PRIMARY KEY,
    media_id TEXT NOT NULL,
    tag_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
    UNIQUE(media_id, tag_id)
);

CREATE INDEX idx_media_tags_media_id ON media_tags(media_id);
CREATE INDEX idx_media_tags_tag_id ON media_tags(tag_id);

-- Duplicate groups table
CREATE TABLE duplicate_groups (
    id TEXT PRIMARY KEY,
    group_type INTEGER NOT NULL DEFAULT 0,
    reference_media_id TEXT NOT NULL,
    similarity_threshold REAL NOT NULL DEFAULT 0.95,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    resolution INTEGER,
    FOREIGN KEY (reference_media_id) REFERENCES media_items(id)
);

CREATE INDEX idx_duplicate_groups_type ON duplicate_groups(group_type);
CREATE INDEX idx_duplicate_groups_resolved ON duplicate_groups(resolved_at);

-- Duplicate members table
CREATE TABLE duplicate_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    media_id TEXT NOT NULL,
    similarity_score REAL NOT NULL DEFAULT 0.0,
    difference_details TEXT,
    FOREIGN KEY (group_id) REFERENCES duplicate_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (media_id) REFERENCES media_items(id) ON DELETE CASCADE,
    UNIQUE(group_id, media_id)
);

CREATE INDEX idx_duplicate_members_group_id ON duplicate_members(group_id);
CREATE INDEX idx_duplicate_members_media_id ON duplicate_members(media_id);

-- Video projects table
CREATE TABLE video_projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    aspect_ratio INTEGER NOT NULL DEFAULT 0,
    duration REAL,
    timeline_data TEXT NOT NULL DEFAULT '{}',
    thumbnail_path TEXT,
    export_path TEXT,
    status INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX idx_video_projects_status ON video_projects(status);
CREATE INDEX idx_video_projects_updated_at ON video_projects(updated_at DESC);

-- App settings table
CREATE TABLE app_settings (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    value TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    description TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);

CREATE INDEX idx_app_settings_category ON app_settings(category);
CREATE INDEX idx_app_settings_key ON app_settings(key);

-- Scan history table
CREATE TABLE scan_history (
    id TEXT PRIMARY KEY,
    drive_id TEXT NOT NULL,
    path_id TEXT,
    started_at TEXT NOT NULL,
    completed_at TEXT,
    status INTEGER NOT NULL DEFAULT 0,
    files_found INTEGER NOT NULL DEFAULT 0,
    files_new INTEGER NOT NULL DEFAULT 0,
    files_updated INTEGER NOT NULL DEFAULT 0,
    files_deleted INTEGER NOT NULL DEFAULT 0,
    errors INTEGER NOT NULL DEFAULT 0,
    error_details TEXT,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (drive_id) REFERENCES drives(id),
    FOREIGN KEY (path_id) REFERENCES scan_paths(id)
);

CREATE INDEX idx_scan_history_drive_id ON scan_history(drive_id);
CREATE INDEX idx_scan_history_started_at ON scan_history(started_at DESC);

-- Full-text search virtual table for media items
CREATE VIRTUAL TABLE media_items_fts USING fts5(
    file_name,
    file_path,
    camera_make,
    camera_model,
    lens_model,
    software,
    artist,
    copyright,
    content='media_items',
    content_rowid='rowid'
);

-- Triggers to keep FTS in sync
CREATE TRIGGER media_items_fts_insert AFTER INSERT ON media_items BEGIN
    INSERT INTO media_items_fts(rowid, file_name, file_path, camera_make, camera_model, lens_model, software, artist, copyright)
    VALUES (new.rowid, new.file_name, new.file_path, new.camera_make, new.camera_model, new.lens_model, new.software, new.artist, new.copyright);
END;

CREATE TRIGGER media_items_fts_delete AFTER DELETE ON media_items BEGIN
    INSERT INTO media_items_fts(media_items_fts, rowid, file_name, file_path, camera_make, camera_model, lens_model, software, artist, copyright)
    VALUES ('delete', old.rowid, old.file_name, old.file_path, old.camera_make, old.camera_model, old.lens_model, old.software, old.artist, old.copyright);
END;

CREATE TRIGGER media_items_fts_update AFTER UPDATE ON media_items BEGIN
    INSERT INTO media_items_fts(media_items_fts, rowid, file_name, file_path, camera_make, camera_model, lens_model, software, artist, copyright)
    VALUES ('delete', old.rowid, old.file_name, old.file_path, old.camera_make, old.camera_model, old.lens_model, old.software, old.artist, old.copyright);
    INSERT INTO media_items_fts(rowid, file_name, file_path, camera_make, camera_model, lens_model, software, artist, copyright)
    VALUES (new.rowid, new.file_name, new.file_path, new.camera_make, new.camera_model, new.lens_model, new.software, new.artist, new.copyright);
END;

-- View for media with album info
CREATE VIEW media_with_albums AS
SELECT
    mi.*,
    GROUP_CONCAT(a.name) as album_names,
    GROUP_CONCAT(a.id) as album_ids
FROM media_items mi
LEFT JOIN album_media am ON mi.id = am.media_id
LEFT JOIN albums a ON am.album_id = a.id
GROUP BY mi.id;

-- View for people with face count
CREATE VIEW people_with_stats AS
SELECT
    p.*,
    COUNT(DISTINCT f.id) as actual_face_count,
    COUNT(DISTINCT f.media_id) as actual_media_count
FROM people p
LEFT JOIN faces f ON p.id = f.person_id
GROUP BY p.id;
