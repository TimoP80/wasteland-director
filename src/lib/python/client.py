#!/usr/bin/env python3
"""
Wasteland Director - Video Generation Client
=============================================

Client-side library for triggering and managing Modal video generation jobs.

Features:
- Async job submission
- Job status polling
- S3 upload integration
- Webhook callbacks
- Retry logic with exponential backoff

Usage:
    from src.lib.python.client import VideoClient

    client = VideoClient()
    job_id = client.generate_video(
        prompt="A post-apocalyptic wasteland with ruins...",
        num_frames=48,
    )
    result = client.wait_for_completion(job_id)
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Callable, Optional

import urllib.request
import urllib.error

# Import Modal components
try:
    import modal
    MODAL_AVAILABLE = True
except ImportError:
    MODAL_AVAILABLE = False

logger = logging.getLogger("wasteland-client")

# ---------------------------------------------------------------------------
# Enums and Data Classes
# ---------------------------------------------------------------------------


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class VideoRequest:
    """Video generation request parameters."""
    prompt: str
    negative_prompt: Optional[str] = None
    width: int = 1024
    height: int = 576
    num_frames: int = 24
    guidance_scale: float = 7.5
    seed: Optional[int] = None
    model_name: str = "stable-video-diffusion"
    webhook_url: Optional[str] = None
    s3_bucket: Optional[str] = None
    s3_key: Optional[str] = None


@dataclass
class VideoResult:
    """Video generation result."""
    job_id: str
    status: JobStatus
    video_url: Optional[str] = None
    preview_base64: Optional[str] = None
    error: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None
    created_at: Optional[str] = None
    completed_at: Optional[str] = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "VideoResult":
        return cls(
            job_id=data.get("job_id", ""),
            status=JobStatus(data.get("status", "pending")),
            video_url=data.get("video_url"),
            preview_base64=data.get("preview_base64"),
            error=data.get("error"),
            metadata=data.get("metadata"),
            created_at=data.get("created_at"),
            completed_at=data.get("completed_at"),
        )


# ---------------------------------------------------------------------------
# Video Client
# ---------------------------------------------------------------------------


class VideoClient:
    """Client for Modal video generation service."""

    POLL_INTERVAL = 5
    MAX_RETRIES = 3
    RETRY_BASE_DELAY = 1.0

    def __init__(
        self,
        modal_token_id: Optional[str] = None,
        modal_token_secret: Optional[str] = None,
        webhook_secret: Optional[str] = None,
        max_concurrent: int = 5,
    ):
        self.modal_token_id = modal_token_id or os.getenv("MODAL_TOKEN_ID")
        self.modal_token_secret = modal_token_secret or os.getenv("MODAL_TOKEN_SECRET")
        self.webhook_secret = webhook_secret or os.getenv("WEBHOOK_SECRET")
        self.max_concurrent = max_concurrent
        self._semaphore: Optional[asyncio.Semaphore] = None

        if MODAL_AVAILABLE:
            self._init_modal()

    def _init_modal(self) -> None:
        """Initialize Modal client."""
        if self.modal_token_id and self.modal_token_secret:
            # Token-based authentication would be used here
            pass

    def generate_video(self, request: VideoRequest) -> str:
        """
        Submit a video generation job.

        Returns:
            job_id: Unique identifier for the job
        """
        if MODAL_AVAILABLE:
            return self._generate_modal(request)
        else:
            return self._generate_stub(request)

    def _generate_modal(self, request: VideoRequest) -> str:
        """Generate video via Modal function call."""
        from modal_app import queue_video, job_manager

        req = VideoRequest(
            prompt=request.prompt,
            negative_prompt=request.negative_prompt,
            width=request.width,
            height=request.height,
            num_frames=request.num_frames,
            guidance_scale=request.guidance_scale,
            seed=request.seed,
            model_name=request.model_name,
        )
        req.validate()

        job_id = job_manager.create_job(req)

        # In production, this would be async: queue_video.spawn(...)
        # For local/testing, use .local()
        try:
            queue_video.local(
                prompt=request.prompt,
                negative_prompt=request.negative_prompt,
                width=request.width,
                height=request.height,
                num_frames=request.num_frames,
                guidance_scale=request.guidance_scale,
                seed=request.seed,
                model_name=request.model_name,
                job_id=job_id,
            )

            result = job_manager.get_job(job_id)
            if result:
                return job_id
        except Exception as e:
            logger.error(f"Modal generation failed: {e}")
            raise

        return job_id

    def _generate_stub(self, request: VideoRequest) -> str:
        """Generate stub job ID for testing without Modal."""
        job_id = f"stub_{uuid.uuid4().hex[:12]}"
        logger.warning("Modal not available - returning stub job ID")
        return job_id

    def get_job_status(self, job_id: str) -> VideoResult:
        """Get current status of a job."""
        if MODAL_AVAILABLE:
            from modal_app import get_job_status

            result = get_job_status.local(job_id=job_id)
            return VideoResult.from_dict(result)
        else:
            return VideoResult(
                job_id=job_id,
                status=JobStatus.PENDING,
                error="Modal not available",
            )

    def wait_for_completion(
        self,
        job_id: str,
        timeout: int = 1800,
        poll_interval: int = None,
    ) -> VideoResult:
        """
        Poll for job completion.

        Args:
            job_id: Job identifier
            timeout: Maximum wait time in seconds
            poll_interval: Seconds between status checks

        Returns:
            VideoResult with final status
        """
        poll_interval = poll_interval or self.POLL_INTERVAL
        start_time = time.time()

        while time.time() - start_time < timeout:
            result = self.get_job_status(job_id)

            if result.status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED):
                return result

            time.sleep(poll_interval)

        return VideoResult(
            job_id=job_id,
            status=JobStatus.FAILED,
            error=f"Timeout after {timeout} seconds",
        )

    def download_video(self, job_id: str, output_path: str) -> bool:
        """Download generated video to local path."""
        result = self.get_job_status(job_id)

        if result.status != JobStatus.COMPLETED or not result.video_url:
            logger.error(f"Job {job_id} not completed or no video URL")
            return False

        # Handle Modal volume URL format
        if result.video_url.startswith("modal://"):
            logger.warning("Modal volume download requires Modal client")
            return False

        try:
            urllib.request.urlretrieve(result.video_url, output_path)
            return True
        except Exception as e:
            logger.error(f"Download failed: {e}")
            return False

    async def generate_batch(
        self,
        requests: list[VideoRequest],
        callback: Optional[Callable[[VideoResult], None]] = None,
    ) -> list[VideoResult]:
        """
        Generate multiple videos concurrently.

        Args:
            requests: List of video generation requests
            callback: Optional callback for each completed job

        Returns:
            List of VideoResult objects
        """
        self._semaphore = asyncio.Semaphore(self.max_concurrent)

        async def process_request(request: VideoRequest) -> VideoResult:
            async with self._semaphore:
                job_id = self.generate_video(request)
                result = self.wait_for_completion(job_id)
                if callback:
                    callback(result)
                return result

        tasks = [process_request(req) for req in requests]
        return await asyncio.gather(*tasks)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def main():
    """CLI entry point."""
    import argparse

    parser = argparse.ArgumentParser(
        description="Video Generation Client for Modal"
    )
    parser.add_argument("prompt", help="Video generation prompt")
    parser.add_argument("--negative-prompt", default=None)
    parser.add_argument("--width", type=int, default=1024)
    parser.add_argument("--height", type=int, default=576)
    parser.add_argument("--num-frames", type=int, default=24)
    parser.add_argument("--guidance-scale", type=float, default=7.5)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--model", default="stable-video-diffusion")
    parser.add_argument("--wait", action="store_true", help="Wait for completion")
    parser.add_argument("--timeout", type=int, default=600)

    args = parser.parse_args()

    client = VideoClient()
    request = VideoRequest(
        prompt=args.prompt,
        negative_prompt=args.negative_prompt,
        width=args.width,
        height=args.height,
        num_frames=args.num_frames,
        guidance_scale=args.guidance_scale,
        seed=args.seed,
        model_name=args.model,
    )

    job_id = client.generate_video(request)
    print(f"Job ID: {job_id}")

    if args.wait:
        result = client.wait_for_completion(job_id, timeout=args.timeout)
        print(json.dumps(result.to_dict(), indent=2))


if __name__ == "__main__":
    main()