import os
import uuid
import cv2
import numpy as np
from PIL import Image
import io
from typing import Tuple, Dict, Any
from backend.app.core.config import settings

class StorageService:
    def __init__(self):
        self.upload_dir = settings.STORAGE_DIR
        self.thumbnail_dir = settings.THUMBNAILS_DIR
        os.makedirs(self.upload_dir, exist_ok=True)
        os.makedirs(self.thumbnail_dir, exist_ok=True)

    def save_evidence_image(self, file_bytes: bytes, filename: str) -> Dict[str, str]:
        """
        Saves original and sanitized image, and generates a fast thumbnail.
        Strips sensitive EXIF metadata from public/processed copies.
        """
        unique_id = str(uuid.uuid4())
        ext = filename.split(".")[-1].lower() if "." in filename else "jpg"
        if ext not in settings.ALLOWED_EXTENSIONS:
            ext = "jpg"
            
        orig_filename = f"{unique_id}_orig.{ext}"
        processed_filename = f"{unique_id}_clean.{ext}"
        annotated_filename = f"{unique_id}_annotated.{ext}"
        thumb_filename = f"{unique_id}_thumb.{ext}"
        
        orig_path = os.path.join(self.upload_dir, orig_filename)
        processed_path = os.path.join(self.upload_dir, processed_filename)
        annotated_path = os.path.join(self.upload_dir, annotated_filename)
        thumb_path = os.path.join(self.thumbnail_dir, thumb_filename)
        
        # 1. Write original private evidence
        with open(orig_path, "wb") as f:
            f.write(file_bytes)
            
        # 2. Decode with PIL to strip EXIF and save sanitized image
        pil_img = Image.open(io.BytesIO(file_bytes))
        # Convert RGBA/P to RGB for JPEG compatibility
        if pil_img.mode in ("RGBA", "P"):
            pil_img = pil_img.convert("RGB")
            
        # Strip EXIF by saving pure pixel data
        pil_img.save(processed_path, format="JPEG", quality=90)
        
        # 3. Generate thumbnail (320x240)
        thumb_img = pil_img.copy()
        thumb_img.thumbnail((320, 240), Image.Resampling.LANCZOS)
        thumb_img.save(thumb_path, format="JPEG", quality=80)
        
        return {
            "original_image_path": orig_path,
            "processed_image_path": processed_path,
            "annotated_image_path": annotated_path,
            "thumbnail_path": thumb_path,
            "original_filename": orig_filename,
            "processed_filename": processed_filename,
            "annotated_filename": annotated_filename,
            "thumbnail_filename": thumb_filename
        }

storage_service = StorageService()
