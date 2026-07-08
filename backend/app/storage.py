import os
import shutil
import uuid

from .config import settings

try:
    import boto3
except ImportError:
    boto3 = None


class LocalStorage:
    backend = "local"

    def __init__(self, base_dir: str):
        self.base_dir = base_dir
        os.makedirs(base_dir, exist_ok=True)

    def save(self, filename: str, data: bytes) -> tuple[str, str]:
        key = f"{uuid.uuid4().hex}_{filename}"
        path = os.path.join(self.base_dir, key)
        with open(path, "wb") as f:
            f.write(data)
        return key, f"/storage/{key}"

    def save_path(self, filename: str, src_path: str) -> tuple[str, str]:
        key = f"{uuid.uuid4().hex}_{filename}"
        dest = os.path.join(self.base_dir, key)
        shutil.copyfile(src_path, dest)
        return key, f"/storage/{key}"

    def delete(self, key: str):
        path = os.path.join(self.base_dir, key)
        if os.path.exists(path):
            os.remove(path)

    def full_path(self, key: str) -> str:
        return os.path.join(self.base_dir, key)


class S3Storage:
    backend = "s3"

    def __init__(self):
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.AWS_ENDPOINT_URL_S3,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        self.bucket = settings.BUCKET_NAME

    def save(self, filename: str, data: bytes) -> tuple[str, str]:
        key = f"{uuid.uuid4().hex}_{filename}"
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data)
        url = f"{settings.AWS_ENDPOINT_URL_S3}/{self.bucket}/{key}"
        return key, url

    def save_path(self, filename: str, src_path: str) -> tuple[str, str]:
        with open(src_path, "rb") as f:
            return self.save(filename, f.read())

    def delete(self, key: str):
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def full_path(self, key: str) -> str:
        return key


def get_storage():
    if settings.AWS_ENDPOINT_URL_S3 and boto3 is not None:
        try:
            return S3Storage()
        except Exception:
            pass
    return LocalStorage(settings.STORAGE_DIR)


storage = get_storage()
