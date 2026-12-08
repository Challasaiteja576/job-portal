import os
import uuid
import zipfile
from io import BytesIO

from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image


def resume_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"resumes/{uuid.uuid4().hex}{ext}"


def application_resume_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"application_resumes/{uuid.uuid4().hex}{ext}"


def company_logo_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"company_logos/{uuid.uuid4().hex}{ext}"


def validate_resume_file(file_obj):
    """Validate resume extension, max size, and file magic bytes (PDF/DOCX)."""
    if file_obj is None:
        return

    max_size = getattr(settings, "MAX_UPLOAD_SIZE_BYTES", 5 * 1024 * 1024)
    if file_obj.size > max_size:
        raise ValidationError(f"Resume file size must not exceed {max_size // (1024 * 1024)} MB.")

    ext = os.path.splitext(file_obj.name)[1].lower()
    allowed_exts = getattr(settings, "ALLOWED_RESUME_EXTENSIONS", [".pdf", ".docx"])
    if ext not in allowed_exts:
        raise ValidationError("Only PDF (.pdf) and Word (.docx) resume files are allowed.")

    # Verify magic signature without consuming the file stream permanently
    pos = file_obj.tell()
    file_obj.seek(0)
    header = file_obj.read(8)
    file_obj.seek(0)

    if ext == ".pdf":
        if not header.startswith(b"%PDF-"):
            raise ValidationError("Invalid PDF file signature.")
    elif ext == ".docx":
        if not header.startswith(b"PK\x03\x04"):
            raise ValidationError("Invalid DOCX file signature.")
        content = file_obj.read()
        file_obj.seek(0)
        try:
            with zipfile.ZipFile(BytesIO(content)) as zf:
                names = zf.namelist()
                if not any(name.startswith("word/") for name in names):
                    raise ValidationError("Invalid DOCX structure.")
        except zipfile.BadZipFile as exc:
            raise ValidationError("Corrupted or invalid DOCX file.") from exc

    file_obj.seek(pos)


def validate_image_file(file_obj):
    """Validate image extension, size, and integrity using Pillow."""
    if file_obj is None:
        return

    max_size = getattr(settings, "MAX_UPLOAD_SIZE_BYTES", 5 * 1024 * 1024)
    if file_obj.size > max_size:
        raise ValidationError(f"Image size must not exceed {max_size // (1024 * 1024)} MB.")

    ext = os.path.splitext(file_obj.name)[1].lower()
    allowed_exts = getattr(settings, "ALLOWED_IMAGE_EXTENSIONS", [".jpg", ".jpeg", ".png", ".webp"])
    if ext not in allowed_exts:
        raise ValidationError("Allowed image formats are JPG, JPEG, PNG, and WEBP.")

    pos = file_obj.tell()
    file_obj.seek(0)
    try:
        img = Image.open(file_obj)
        img.verify()
    except Exception as exc:
        raise ValidationError("Invalid or corrupted image file.") from exc
    finally:
        file_obj.seek(pos)
