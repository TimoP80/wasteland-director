#!/usr/bin/env python3
"""
Wasteland Director - Cloud Storage Integration
===============================================

S3 and Modal Volumes integration for video input/output handling.

Features:
- S3 upload/download with multipart support for large files
- Modal Volumes mounting and file management
- Pre-signed URL generation
- Metadata tagging
"""

from __future__ import annotations

import asyncio
import json
import logging
import mimetypes
import os
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger("wasteland-storage")

# ---------------------------------------------------------------------------
# S3 Integration
# ---------------------------------------------------------------------------


@dataclass
class S3Config:
    """S3 configuration."""
    bucket: str
    region: str = "us-east-1"
    access_key_id: Optional[str] = None
    secret_access_key: Optional[str] = None
    endpoint_url: Optional[str] = None


class S3Storage:
    """S3 storage handler with multipart upload support."""

    def __init__(self, config: S3Config):
        self.config = config
        self._client = None

    @property
    def client(self):
        """Lazy-load boto3 client."""
        if self._client is None:
            import boto3
            from botocore.config import Config

            self._client = boto3.client(
                "s3",
                region_name=self.config.region,
                endpoint_url=self.config.endpoint_url,
                aws_access_key_id=self.config.access_key_id or os.getenv("AWS_ACCESS_KEY_ID"),
                aws_secret_access_key=self.config.secret_access_key or os.getenv("AWS_SECRET_ACCESS_KEY"),
                config=Config(
                    multipart_threshold=100 * 1024 * 1024,  # 100MB
                    max_pool_connections=10,
                ),
            )
        return self._client

    def upload_file(
        self,
        local_path: str,
        remote_key: str,
        metadata: Optional[dict[str, str]] = None,
    ) -> str:
        """
        Upload file to S3 with multipart support.

        Args:
            local_path: Local file path
            remote_key: S3 object key
            metadata: Optional metadata to attach

        Returns:
            S3 URL of uploaded file
        """
        try:
            extra_args = {}
            if metadata:
                extra_args["Metadata"] = metadata

            content_type, _ = mimetypes.guess_type(local_path)
            if content_type:
                extra_args["ContentType"] = content_type

            self.client.upload_file(
                local_path,
                self.config.bucket,
                remote_key,
                ExtraArgs=extra_args,
            )

            url = f"s3://{self.config.bucket}/{remote_key}"
            logger.info(f"Uploaded {local_path} to {url}")
            return url

        except Exception as e:
            logger.error(f"Upload failed: {e}")
            raise

    def upload_bytes(
        self,
        data: bytes,
        remote_key: str,
        content_type: str = "application/octet-stream",
    ) -> str:
        """Upload bytes directly to S3."""
        try:
            self.client.put_object(
                Bucket=self.config.bucket,
                Key=remote_key,
                Body=data,
                ContentType=content_type,
            )
            return f"s3://{self.config.bucket}/{remote_key}"
        except Exception as e:
            logger.error(f"Upload failed: {e}")
            raise

    def download_file(self, remote_key: str, local_path: str) -> int:
        """
        Download file from S3.

        Returns:
            Size of downloaded file in bytes
        """
        try:
            Path(local_path).parent.mkdir(parents=True, exist_ok=True)
            self.client.download_file(
                self.config.bucket,
                remote_key,
                local_path,
            )
            size = Path(local_path).stat().st_size
            logger.info(f"Downloaded s3://{self.config.bucket}/{remote_key} ({size} bytes)")
            return size
        except Exception as e:
            logger.error(f"Download failed: {e}")
            raise

    def generate_presigned_url(
        self,
        remote_key: str,
        expiration: int = 3600,
    ) -> str:
        """
        Generate a presigned URL for downloading.

        Args:
            remote_key: S3 object key
            expiration: URL validity in seconds

        Returns:
            Presigned URL
        """
        url = self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.config.bucket, "Key": remote_key},
            ExpiresIn=expiration,
        )
        return url

    def delete_object(self, remote_key: str) -> bool:
        """Delete object from S3."""
        try:
            self.client.delete_object(
                Bucket=self.config.bucket,
                Key=remote_key,
            )
            return True
        except Exception as e:
            logger.error(f"Delete failed: {e}")
            return False


# ---------------------------------------------------------------------------
# Modal Volumes Integration
# ---------------------------------------------------------------------------


class ModalVolumeManager:
    """Manager for Modal Volumes."""

    def __init__(self, volume_name: str = "wasteland-video-output"):
        self.volume_name = volume_name
        self._volume = None

        try:
            import modal
            self._volume = modal.Volume.from_name(volume_name, create_if_missing=True)
        except ImportError:
            logger.warning("Modal not installed - volume operations disabled")

    def exists(self) -> bool:
        """Check if volume exists."""
        return self._volume is not None

    def commit(self) -> None:
        """Commit changes to volume."""
        if self._volume:
            self._volume.commit()

    def list_files(self, prefix: str = "") -> list[str]:
        """List files in volume."""
        if self._volume:
            # Modal Volume doesn't have direct list - files are accessed via path
            return []
        return []

    def read_file(self, path: str) -> Optional[bytes]:
        """Read file from volume."""
        if self._volume:
            try:
                with open(f"/output/{path}", "rb") as f:
                    return f.read()
            except FileNotFoundError:
                return None
        return None

    def write_file(self, path: str, data: bytes) -> str:
        """
        Write file to volume.

        Returns:
            Path to written file
        """
        if self._volume:
            import os
            os.makedirs("/output", exist_ok=True)
            full_path = f"/output/{path}"
            with open(full_path, "wb") as f:
                f.write(data)
            return full_path
        raise RuntimeError("Volume not available")


# ---------------------------------------------------------------------------
# Factory Functions
# ---------------------------------------------------------------------------


def create_s3_storage(
    bucket: str,
    region: str = "us-east-1",
    **kwargs: Any,
) -> S3Storage:
    """Create S3 storage instance from environment or kwargs."""
    return S3Storage(
        S3Config(
            bucket=bucket,
            region=region,
            access_key_id=kwargs.get("access_key_id") or os.getenv("AWS_ACCESS_KEY_ID"),
            secret_access_key=kwargs.get("secret_access_key") or os.getenv("AWS_SECRET_ACCESS_KEY"),
            endpoint_url=kwargs.get("endpoint_url") or os.getenv("AWS_ENDPOINT_URL"),
        )
    )


def get_volume_manager(name: str = "wasteland-video-output") -> ModalVolumeManager:
    """Get Modal volume manager."""
    return ModalVolumeManager(name)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Cloud Storage Management")
    subparsers = parser.add_subparsers(dest="cmd", required=True)

    # Upload
    up = subparsers.add_parser("upload")
    up.add_argument("local_path")
    up.add_argument("bucket")
    up.add_argument("remote_key")

    # Download
    down = subparsers.add_parser("download")
    down.add_argument("bucket")
    down.add_argument("remote_key")
    down.add_argument("local_path")

    # URL
    url = subparsers.add_parser("url")
    url.add_argument("bucket")
    url.add_argument("remote_key")
    url.add_argument("--expire", type=int, default=3600)

    args = parser.parse_args()

    s3 = create_s3_storage(args.bucket)

    if args.cmd == "upload":
        url = s3.upload_file(args.local_path, args.remote_key)
        print(url)
    elif args.cmd == "download":
        size = s3.download_file(args.remote_key, args.local_path)
        print(f"Downloaded {size} bytes")
    elif args.cmd == "url":
        url = s3.generate_presigned_url(args.remote_key, args.expire)
        print(url)