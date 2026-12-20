use crate::db::Database;
use crate::error::{AppError, Result};
use crate::models::*;
use chrono::{DateTime, Utc};
use image::{DynamicImage, GenericImageView, ImageFormat};
use ndarray::{Array4, Axis, s};
use ort::{GraphOptimizationLevel, Session, SessionBuilder};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::RwLock;
use tracing::{debug, error, info, warn};
use uuid::Uuid;

pub struct AIEngine {
    app_handle: AppHandle,
    db: Arc<Database>,
    face_detector: Arc<RwLock<Option<FaceDetector>>>,
    face_embedder: Arc<RwLock<Option<FaceEmbedder>>>,
    categorizer: Arc<RwLock<Option<Categorizer>>>,
    is_initialized: Arc<RwLock<bool>>,
}

struct FaceDetector {
    session: Session,
    input_name: String,
    output_names: Vec<String>,
    input_size: (u32, u32),
}

struct FaceEmbedder {
    session: Session,
    input_name: String,
    output_name: String,
    input_size: (u32, u32),
}

struct Categorizer {
    session: Session,
    input_name: String,
    output_name: String,
    input_size: (u32, u32),
    labels: Vec<String>,
}

impl AIEngine {
    pub fn new(app_handle: AppHandle) -> Result<Self> {
        let db = app_handle.state::<Arc<Database>>().inner().clone();

        Ok(Self {
            app_handle,
            db,
            face_detector: Arc::new(RwLock::new(None)),
            face_embedder: Arc::new(RwLock::new(None)),
            categorizer: Arc::new(RwLock::new(None)),
            is_initialized: Arc::new(RwLock::new(false)),
        })
    }

    pub async fn initialize(&self) -> Result<()> {
        let mut initialized = self.is_initialized.write().await;
        if *initialized {
            return Ok(());
        }

        info!("Initializing AI engine...");

        // Try to load models from app data directory
        let app_data_dir = self
            .app_handle
            .path()
            .app_data_dir()
            .map_err(|e| AppError::Config(e.to_string()))?
            .join("models");

        // Load face detection model (RetinaFace or SCRFD)
        if let Ok(detector) = Self::load_face_detector(&app_data_dir).await {
            *self.face_detector.write().await = Some(detector);
            info!("Face detector loaded");
        } else {
            warn!("Face detector model not found, using fallback");
        }

        // Load face embedding model (ArcFace or similar)
        if let Ok(embedder) = Self::load_face_embedder(&app_data_dir).await {
            *self.face_embedder.write().await = Some(embedder);
            info!("Face embedder loaded");
        } else {
            warn!("Face embedder model not found, using fallback");
        }

        // Load categorization model (MobileNet or EfficientNet)
        if let Ok(categorizer) = Self::load_categorizer(&app_data_dir).await {
            *self.categorizer.write().await = Some(categorizer);
            info!("Categorizer loaded");
        } else {
            warn!("Categorizer model not found, using fallback");
        }

        *initialized = true;
        info!("AI engine initialized");
        Ok(())
    }

    async fn load_face_detector(model_dir: &Path) -> Result<FaceDetector> {
        let model_path = model_dir.join("face_detector.onnx");
        if !model_path.exists() {
            return Err(AppError::AI("Face detector model not found".to_string()));
        }

        let session = SessionBuilder::new()?
            .with_optimization_level(GraphOptimizationLevel::Level3)?
            .with_intra_threads(4)?
            .commit_from_file(&model_path)?;

        let input_name = session.inputs[0].name.clone();
        let output_names: Vec<String> = session.outputs.iter().map(|o| o.name.clone()).collect();

        // Assume input size is 640x640 for RetinaFace/SCRFD
        Ok(FaceDetector {
            session,
            input_name,
            output_names,
            input_size: (640, 640),
        })
    }

    async fn load_face_embedder(model_dir: &Path) -> Result<FaceEmbedder> {
        let model_path = model_dir.join("face_embedder.onnx");
        if !model_path.exists() {
            return Err(AppError::AI("Face embedder model not found".to_string()));
        }

        let session = SessionBuilder::new()?
            .with_optimization_level(GraphOptimizationLevel::Level3)?
            .with_intra_threads(4)?
            .commit_from_file(&model_path)?;

        let input_name = session.inputs[0].name.clone();
        let output_name = session.outputs[0].name.clone();

        // Assume input size is 112x112 for ArcFace
        Ok(FaceEmbedder {
            session,
            input_name,
            output_name,
            input_size: (112, 112),
        })
    }

    async fn load_categorizer(model_dir: &Path) -> Result<Categorizer> {
        let model_path = model_dir.join("categorizer.onnx");
        let labels_path = model_dir.join("categorizer_labels.txt");

        if !model_path.exists() {
            return Err(AppError::AI("Categorizer model not found".to_string()));
        }

        let session = SessionBuilder::new()?
            .with_optimization_level(GraphOptimizationLevel::Level3)?
            .with_intra_threads(4)?
            .commit_from_file(&model_path)?;

        let input_name = session.inputs[0].name.clone();
        let output_name = session.outputs[0].name.clone();

        // Load labels
        let labels = if labels_path.exists() {
            std::fs::read_to_string(&labels_path)?
                .lines()
                .map(|s| s.to_string())
                .collect()
        } else {
            // Default categories
            vec![
                "beach".to_string(),
                "mountain".to_string(),
                "city".to_string(),
                "park".to_string(),
                "restaurant".to_string(),
                "hotel".to_string(),
                "airport".to_string(),
                "tourist_attraction".to_string(),
                "animals".to_string(),
                "dogs".to_string(),
                "cats".to_string(),
                "cars".to_string(),
                "buildings".to_string(),
                "flowers".to_string(),
                "food".to_string(),
                "nature".to_string(),
                "sports".to_string(),
                "documents".to_string(),
                "artwork".to_string(),
                "wedding".to_string(),
                "birthday".to_string(),
                "holiday".to_string(),
                "vacation".to_string(),
                "graduation".to_string(),
                "party".to_string(),
                "family_gathering".to_string(),
                "business_event".to_string(),
            ]
        };

        // Assume input size is 224x224 for MobileNet/EfficientNet
        Ok(Categorizer {
            session,
            input_name,
            output_name,
            input_size: (224, 224),
            labels,
        })
    }

    // Face detection
    pub async fn detect_faces(&self, image_path: &str) -> Result<Vec<DetectedFace>> {
        let detector_guard = self.face_detector.read().await;
        let detector = match detector_guard.as_ref() {
            Some(d) => d,
            None => return Err(AppError::AI("Face detector not initialized".to_string())),
        };

        let image = image::open(image_path)?;
        let (orig_width, orig_height) = image.dimensions();

        // Preprocess image
        let input_tensor = Self::preprocess_image(&image, detector.input_size)?;

        // Run inference
        let outputs = detector
            .session
            .run(ort::inputs![detector.input_name.as_str() => input_tensor]?)?;

        // Parse outputs (format depends on model)
        // This is a simplified version - actual implementation depends on model output format
        let faces =
            Self::parse_face_detections(&outputs, orig_width, orig_height, detector.input_size)?;

        Ok(faces)
    }

    fn preprocess_image(image: &DynamicImage, target_size: (u32, u32)) -> Result<Array4<f32>> {
        let resized = image.resize_exact(
            target_size.0,
            target_size.1,
            image::imageops::FilterType::Lanczos3,
        );

        let rgb = resized.to_rgb8();
        let mut input = Array4::zeros((1, 3, target_size.1 as usize, target_size.0 as usize));

        for y in 0..target_size.1 as usize {
            for x in 0..target_size.0 as usize {
                let pixel = rgb.get_pixel(x as u32, y as u32);
                input[[0, 0, y, x]] = pixel[0] as f32 / 255.0;
                input[[0, 1, y, x]] = pixel[1] as f32 / 255.0;
                input[[0, 2, y, x]] = pixel[2] as f32 / 255.0;
            }
        }

        Ok(input)
    }

    fn parse_face_detections(
        outputs: &ort::Outputs,
        orig_width: u32,
        orig_height: u32,
        input_size: (u32, u32),
    ) -> Result<Vec<DetectedFace>> {
        // This is a simplified parser - actual implementation depends on model output format
        // For RetinaFace/SCRFD, outputs typically include: boxes, scores, landmarks

        let mut faces = Vec::new();

        // Try to get boxes and scores from outputs
        if let Some(boxes_tensor) = outputs.get(0) {
            if let Some(scores_tensor) = outputs.get(1) {
                let boxes = boxes_tensor.try_extract_tensor::<f32>()?;
                let scores = scores_tensor.try_extract_tensor::<f32>()?;

                let scale_x = orig_width as f32 / input_size.0 as f32;
                let scale_y = orig_height as f32 / input_size.1 as f32;

                // Iterate through detections
                for i in 0..scores.len() {
                    if scores[i] > 0.5 {
                        let x1 = boxes[[i, 0]] * scale_x;
                        let y1 = boxes[[i, 1]] * scale_y;
                        let x2 = boxes[[i, 2]] * scale_x;
                        let y2 = boxes[[i, 3]] * scale_y;

                        faces.push(DetectedFace {
                            bounding_box: BoundingBox {
                                x: x1,
                                y: y1,
                                width: x2 - x1,
                                height: y2 - y1,
                            },
                            confidence: scores[i],
                            landmarks: None,
                        });
                    }
                }
            }
        }

        Ok(faces)
    }

    // Face embedding
    pub async fn extract_face_embedding(
        &self,
        image_path: &str,
        face: &DetectedFace,
    ) -> Result<Vec<f32>> {
        let embedder_guard = self.face_embedder.read().await;
        let embedder = match embedder_guard.as_ref() {
            Some(e) => e,
            None => return Err(AppError::AI("Face embedder not initialized".to_string())),
        };

        let image = image::open(image_path)?;

        // Crop and align face
        let face_img = Self::crop_and_align_face(&image, &face.bounding_box, embedder.input_size)?;

        // Preprocess
        let input_tensor = Self::preprocess_image(&face_img, embedder.input_size)?;

        // Run inference
        let outputs = embedder
            .session
            .run(ort::inputs![embedder.input_name.as_str() => input_tensor]?)?;

        // Extract embedding
        if let Some(output) = outputs.get(&embedder.output_name) {
            let embedding = output.try_extract_tensor::<f32>()?;
            let embedding_vec: Vec<f32> = embedding.iter().copied().collect();

            // Normalize embedding
            let norm: f32 = embedding_vec.iter().map(|x| x * x).sum::<f32>().sqrt();
            let normalized: Vec<f32> = embedding_vec.iter().map(|x| x / norm).collect();

            return Ok(normalized);
        }

        Err(AppError::AI("Failed to extract face embedding".to_string()))
    }

    fn crop_and_align_face(
        image: &DynamicImage,
        bbox: &BoundingBox,
        target_size: (u32, u32),
    ) -> Result<DynamicImage> {
        let (img_w, img_h) = image.dimensions();

        // Expand bounding box slightly
        let expand_factor = 1.3;
        let cx = bbox.x + bbox.width / 2.0;
        let cy = bbox.y + bbox.height / 2.0;
        let size = bbox.width.max(bbox.height) * expand_factor;

        let x1 = (cx - size / 2.0).max(0.0) as u32;
        let y1 = (cy - size / 2.0).max(0.0) as u32;
        let x2 = (cx + size / 2.0).min(img_w as f32) as u32;
        let y2 = (cy + size / 2.0).min(img_h as f32) as u32;

        let cropped = image.crop_imm(x1, y1, x2 - x1, y2 - y1);
        let resized = cropped.resize_exact(
            target_size.0,
            target_size.1,
            image::imageops::FilterType::Lanczos3,
        );

        Ok(resized)
    }

    // Image categorization
    pub async fn categorize_image(&self, image_path: &str) -> Result<Vec<(String, f32)>> {
        let categorizer_guard = self.categorizer.read().await;
        let categorizer = match categorizer_guard.as_ref() {
            Some(c) => c,
            None => return Err(AppError::AI("Categorizer not initialized".to_string())),
        };

        let image = image::open(image_path)?;
        let input_tensor = Self::preprocess_image(&image, categorizer.input_size)?;

        let outputs = categorizer
            .session
            .run(ort::inputs![categorizer.input_name.as_str() => input_tensor]?)?;

        if let Some(output) = outputs.get(&categorizer.output_name) {
            let probs = output.try_extract_tensor::<f32>()?;
            let probs_vec: Vec<f32> = probs.iter().copied().collect();

            // Get top categories
            let mut indexed: Vec<(usize, f32)> =
                probs_vec.iter().enumerate().map(|(i, &v)| (i, v)).collect();
            indexed.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap());

            let results: Vec<(String, f32)> = indexed
                .into_iter()
                .take(10)
                .filter_map(|(i, conf)| {
                    if conf > 0.1 && i < categorizer.labels.len() {
                        Some((categorizer.labels[i].clone(), conf))
                    } else {
                        None
                    }
                })
                .collect();

            return Ok(results);
        }

        Err(AppError::AI("Failed to categorize image".to_string()))
    }

    // Face recognition pipeline
    pub async fn process_media_faces(&self, media_id: Uuid) -> Result<Vec<Face>> {
        let db = self.db.clone();
        let media_item = db
            .get_media_item(media_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Media item not found".to_string()))?;

        // Only process images
        if media_item.media_type != MediaType::Image {
            return Ok(Vec::new());
        }

        // Detect faces
        let detected_faces = self.detect_faces(&media_item.file_path).await?;

        let mut faces = Vec::new();

        for detected in detected_faces {
            // Extract embedding
            let embedding = self
                .extract_face_embedding(&media_item.file_path, &detected)
                .await?;

            // Create face record
            let face = Face {
                id: Uuid::new_v4(),
                person_id: None, // Will be assigned during clustering
                media_id,
                embedding,
                bounding_box: detected.bounding_box,
                confidence: detected.confidence,
                quality_score: Self::calculate_quality_score(&detected),
                landmarks: detected.landmarks,
                pose: None,
                age_estimate: None,
                gender_estimate: None,
                emotion: None,
                is_verified: false,
                created_at: Utc::now(),
            };

            faces.push(face);
        }

        Ok(faces)
    }

    fn calculate_quality_score(detected: &DetectedFace) -> f32 {
        // Simple quality score based on face size and confidence
        let area = detected.bounding_box.width * detected.bounding_box.height;
        let size_score = (area / 10000.0).min(1.0);
        (size_score + detected.confidence) / 2.0
    }

    // Face clustering
    pub async fn cluster_faces(&self, threshold: f32) -> Result<Vec<FaceCluster>> {
        // Get all faces with embeddings
        let faces = sqlx::query_as::<_, Face>(
            "SELECT * FROM faces WHERE embedding IS NOT NULL AND embedding != '[]'",
        )
        .fetch_all(self.db.pool())
        .await?;

        // Simple clustering using cosine similarity
        let mut clusters = Vec::new();
        let mut assigned = vec![false; faces.len()];

        for (i, face) in faces.iter().enumerate() {
            if assigned[i] {
                continue;
            }

            let mut cluster = FaceCluster {
                id: Uuid::new_v4(),
                representative_face_id: face.id,
                face_ids: vec![face.id],
                media_ids: vec![face.media_id],
            };

            assigned[i] = true;

            for (j, other_face) in faces.iter().enumerate() {
                if i == j || assigned[j] {
                    continue;
                }

                let similarity = Self::cosine_similarity(&face.embedding, &other_face.embedding);
                if similarity >= threshold {
                    cluster.face_ids.push(other_face.id);
                    cluster.media_ids.push(other_face.media_id);
                    assigned[j] = true;
                }
            }

            // Remove duplicates from media_ids
            cluster.media_ids.sort();
            cluster.media_ids.dedup();

            clusters.push(cluster);
        }

        Ok(clusters)
    }

    fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
        if a.len() != b.len() {
            return 0.0;
        }

        let dot: f32 = a.iter().zip(b.iter()).map(|(x, y)| x * y).sum();
        let norm_a: f32 = a.iter().map(|x| x * x).sum::<f32>().sqrt();
        let norm_b: f32 = b.iter().map(|x| x * x).sum::<f32>().sqrt();

        if norm_a == 0.0 || norm_b == 0.0 {
            0.0
        } else {
            dot / (norm_a * norm_b)
        }
    }

    // Get face matches for a person
    pub async fn find_face_matches(
        &self,
        person_id: Uuid,
        threshold: f32,
    ) -> Result<Vec<FaceMatch>> {
        let person = self
            .db
            .get_person(person_id)
            .await?
            .ok_or_else(|| AppError::NotFound("Person not found".to_string()))?;

        // Get reference embeddings for this person
        let ref_faces = sqlx::query_as::<_, Face>(
            "SELECT * FROM faces WHERE person_id = ? AND embedding IS NOT NULL",
        )
        .bind(person_id.to_string())
        .fetch_all(self.db.pool())
        .await?;

        if ref_faces.is_empty() {
            return Ok(Vec::new());
        }

        // Get all unassigned faces
        let unassigned_faces = sqlx::query_as::<_, Face>(
            "SELECT * FROM faces WHERE person_id IS NULL AND embedding IS NOT NULL",
        )
        .fetch_all(self.db.pool())
        .await?;

        let mut matches = Vec::new();

        for face in unassigned_faces {
            let mut max_similarity = 0.0;
            for ref_face in &ref_faces {
                let sim = Self::cosine_similarity(&face.embedding, &ref_face.embedding);
                max_similarity = max_similarity.max(sim);
            }

            if max_similarity >= threshold {
                matches.push(FaceMatch {
                    face_id: face.id,
                    media_id: face.media_id,
                    similarity: max_similarity,
                    bounding_box: face.bounding_box,
                });
            }
        }

        // Sort by similarity descending
        matches.sort_by(|a, b| b.similarity.partial_cmp(&a.similarity).unwrap());

        Ok(matches)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedFace {
    pub bounding_box: BoundingBox,
    pub confidence: f32,
    pub landmarks: Option<Vec<FaceLandmark>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FaceCluster {
    pub id: Uuid,
    pub representative_face_id: Uuid,
    pub face_ids: Vec<Uuid>,
    pub media_ids: Vec<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FaceMatch {
    pub face_id: Uuid,
    pub media_id: Uuid,
    pub similarity: f32,
    pub bounding_box: BoundingBox,
}
