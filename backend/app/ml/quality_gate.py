import cv2
import numpy as np
import os
import logging
from typing import Dict, Any, List
from backend.app.core.config import settings

logger = logging.getLogger("civicproof.quality_gate")

class OpenCVQualityGate:
    """
    OpenCV Quality, Live Road Validation, and Antifraud Pipeline:
    - Resizing & normalization
    - Blur detection via Laplacian variance
    - Luminance & contrast estimation
    - Human Face detection (Haar Cascade + skin pixel clustering) with visual bounding box output
    - Digital screen / Photo-of-photo / Moire artifact detector
    - Motion blur & camera sweep detector
    - Road surface & texture presence verification
    - Actionable feedback for citizens
    """
    def __init__(
        self,
        blur_threshold: float = settings.BLUR_THRESHOLD,
        min_brightness: float = settings.MIN_BRIGHTNESS,
        max_brightness: float = settings.MAX_BRIGHTNESS,
        min_contrast: float = settings.MIN_CONTRAST,
        min_quality_score: float = settings.MIN_QUALITY_SCORE
    ):
        self.blur_threshold = blur_threshold
        self.min_brightness = min_brightness
        self.max_brightness = max_brightness
        self.min_contrast = min_contrast
        self.min_quality_score = min_quality_score
        
        # Load OpenCV Face Detector Haar Cascade
        cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        if os.path.exists(cascade_path):
            self.face_cascade = cv2.CascadeClassifier(cascade_path)
            logger.info("OpenCV Haar Cascade frontal face detector loaded successfully", extra={"path": cascade_path})
        else:
            self.face_cascade = None
            logger.warning("OpenCV Haar Cascade not found; using color/texture face heuristics")

    def analyze_image(self, image_bytes: bytes) -> Dict[str, Any]:
        """
        Processes raw image bytes through the OpenCV quality gate and road scene validator.
        """
        np_arr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            logger.error("Failed to decode image bytes. Corrupted or invalid format.")
            return {
                "is_valid": False,
                "blur_variance": 0.0,
                "brightness_mean": 0.0,
                "contrast_std": 0.0,
                "noise_estimate": 0.0,
                "face_detected": False,
                "face_boxes": [],
                "screen_detected": False,
                "is_road_surface": False,
                "image_quality_score": 0.0,
                "is_quality_sufficient": False,
                "quality_feedback": "Corrupted or unreadable image file. Please upload a valid JPEG, PNG, or WebP.",
                "width": 0,
                "height": 0
            }

        height, width = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # 1. Human Face Detection (Haar Cascade + Skin Tone Clustering)
        face_detected = False
        face_boxes: List[Dict[str, float]] = []
        
        # A. Haar Cascade Detector
        if self.face_cascade is not None:
            target_w = min(640, width)
            target_h = min(480, height)
            small_gray = cv2.resize(gray, (target_w, target_h))
            faces = self.face_cascade.detectMultiScale(
                small_gray,
                scaleFactor=1.12,
                minNeighbors=3,
                minSize=(24, 24)
            )
            if len(faces) > 0:
                face_detected = True
                for (fx, fy, fw, fh) in faces:
                    face_boxes.append({
                        "x": round(float(fx) / target_w * 100, 1),
                        "y": round(float(fy) / target_h * 100, 1),
                        "width": round(float(fw) / target_w * 100, 1),
                        "height": round(float(fh) / target_h * 100, 1)
                    })
                logger.warning(
                    f"Human face detected by OpenCV Haar Cascade: {len(faces)} face(s) found",
                    extra={"face_count": len(faces), "face_boxes": face_boxes}
                )

        # B. Skin Pixel Ratio Fallback (HSV color space: H in [0, 25], S in [38, 250], V in [50, 255])
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        lower_skin = np.array([0, 38, 50], dtype=np.uint8)
        upper_skin = np.array([25, 250, 255], dtype=np.uint8)
        skin_mask = cv2.inRange(hsv, lower_skin, upper_skin)
        skin_ratio = float(np.sum(skin_mask > 0) / (width * height))
        
        if skin_ratio > 0.18 and not face_detected:
            face_detected = True
            contours, _ = cv2.findContours(skin_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if contours:
                largest_c = max(contours, key=cv2.contourArea)
                cx, cy, cw, ch = cv2.boundingRect(largest_c)
                face_boxes.append({
                    "x": round(float(cx) / width * 100, 1),
                    "y": round(float(cy) / height * 100, 1),
                    "width": round(float(cw) / width * 100, 1),
                    "height": round(float(ch) / height * 100, 1)
                })
            else:
                face_boxes.append({"x": 20.0, "y": 20.0, "width": 60.0, "height": 60.0})
            logger.warning("Human portrait detected via skin pixel clustering", extra={"skin_ratio": round(skin_ratio, 3)})

        # 2. Blur Detection (Variance of Laplacian)
        laplacian = cv2.Laplacian(gray, cv2.CV_64F)
        blur_variance = float(laplacian.var())
        
        # 3. Brightness (Mean luminance)
        brightness_mean = float(np.mean(gray))
        
        # 4. Contrast (Standard deviation of luminance)
        contrast_std = float(np.std(gray))
        
        # 5. Noise Estimation (Gaussian difference)
        blurred_gray = cv2.GaussianBlur(gray, (5, 5), 0)
        noise_diff = cv2.absdiff(gray, blurred_gray)
        noise_estimate = float(np.mean(noise_diff))

        # 6. Directional Motion Blur / Sweep Detection (Ratio of horizontal to vertical gradient variance)
        sobel_x = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        sobel_y = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        var_x = float(np.var(sobel_x))
        var_y = float(np.var(sobel_y))
        motion_ratio = max(var_x, var_y) / (min(var_x, var_y) + 1e-5)
        is_severe_motion = motion_ratio > 8.0 and blur_variance < (self.blur_threshold * 1.5)

        # 7. Screen / Photo-of-a-photo / Moire Pattern Detection
        # Digital screens produce sharp high-frequency periodic grid spikes
        h_grad = np.abs(np.diff(gray, axis=1))
        h_periodicity = np.mean(h_grad[:, ::2]) / (np.mean(h_grad[:, 1::2]) + 1e-5)
        screen_detected = abs(h_periodicity - 1.0) > 0.45 and contrast_std < 25.0

        # 8. Road Surface Texture & Asphalt Presence Verification
        edges = cv2.Canny(gray, 50, 150)
        edge_density = float(np.sum(edges > 0) / (width * height))
        
        # Pure solid colors (indoor wall, blank paper, screen) have near-zero edge density and near-zero contrast
        is_blank_or_solid = edge_density < 0.003 and contrast_std < 12.0
        is_road_surface = not is_blank_or_solid and not face_detected
        
        # 9. Composite Quality Score (0 to 100)
        blur_factor = min(1.0, blur_variance / max(1.0, self.blur_threshold * 2.0))
        bright_dist = abs(brightness_mean - 128.0)
        bright_factor = max(0.0, 1.0 - (bright_dist / 128.0))
        contrast_factor = min(1.0, contrast_std / 40.0)
        texture_factor = min(1.0, edge_density * 25.0)
        
        composite_score = float(round((0.35 * blur_factor + 0.25 * bright_factor + 0.25 * contrast_factor + 0.15 * texture_factor) * 100.0, 1))
        
        # 10. Quality Gate Rule Checking & Actionable Feedback
        is_dark = brightness_mean < self.min_brightness
        is_overexposed = brightness_mean > self.max_brightness
        is_blur = blur_variance < self.blur_threshold and not is_dark

        is_sufficient = (
            not face_detected and
            not is_dark and
            not is_overexposed and
            not screen_detected and
            not is_severe_motion and
            not is_blur and
            not is_blank_or_solid and
            composite_score >= self.min_quality_score
        )

        if is_dark:
            feedback = "Image is underexposed and too dark. Please capture with adequate road lighting."
        elif is_overexposed:
            feedback = "Image is overexposed and washed out. Avoid capturing directly against bright glare."
        elif face_detected:
            feedback = f"Face detected ({len(face_boxes)} person/face found): Please photograph the road surface or pothole directly, avoiding people."
        elif screen_detected and not is_dark:
            feedback = "Screen/Photo-of-photo detected: Please capture the live outdoor road surface directly."
        elif is_severe_motion:
            feedback = "Moving video or camera sweep detected: Hold camera steady on the road surface."
        elif is_blank_or_solid:
            feedback = "No road surface detected: The photo does not appear to contain road or asphalt infrastructure."
        elif is_blur:
            feedback = "Image quality is insufficient due to blurry camera motion. Hold steady and capture a clear shot."
        elif contrast_std < self.min_contrast:
            feedback = "Image has poor contrast. Please capture the road from a closer and clearer angle."
        else:
            feedback = "Live road surface verified. Image quality suitable for AI damage inspection."

        logger.info(
            f"OpenCV Quality Gate result: is_sufficient={is_sufficient}, score={composite_score}, face_detected={face_detected}",
            extra={
                "is_sufficient": is_sufficient,
                "score": composite_score,
                "face_detected": face_detected,
                "blur_variance": round(blur_variance, 1),
                "feedback": feedback
            }
        )

        return {
            "is_valid": True,
            "blur_variance": round(blur_variance, 2),
            "brightness_mean": round(brightness_mean, 2),
            "contrast_std": round(contrast_std, 2),
            "noise_estimate": round(noise_estimate, 2),
            "face_detected": face_detected,
            "face_boxes": face_boxes,
            "screen_detected": screen_detected,
            "is_road_surface": is_road_surface,
            "image_quality_score": composite_score,
            "is_quality_sufficient": is_sufficient,
            "quality_feedback": feedback,
            "width": width,
            "height": height
        }

quality_gate = OpenCVQualityGate()
