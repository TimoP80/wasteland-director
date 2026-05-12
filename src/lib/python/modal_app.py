#!/usr/bin/env python3
"""
Wasteland Director - Modal Video Generation Application
========================================================

Production-ready Modal deployment for asynchronous video rendering.

Architecture:
- Containerized environment with CUDA drivers and PyTorch
- GPU acceleration (A100/H100) with memory optimization
- Asynchronous task queue via Modal Functions
- S3/Modal Volumes integration for cloud storage
- Comprehensive error handling and structured logging

Usage:
    # Deploy to Modal
    modal deploy src/lib/python/modal_app.py

    # Call via client
    python -m src.lib.python.client --prompt "A post-apocalyptic wasteland..."
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sys
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Optional

import modal

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("wasteland-video")

# GPU Configuration
GPU_CONFIG = {
    "A100": {"count": 1, "memory": 80},
    "H100": {"count": 1, "memory": 80},
}

# Model Registry
MODELS = {
    "stable-video-diffusion": "stabilityai/stable-video-diffusion-img2vid-xt",
    "cogvideox": "THUDM/CogVideoX-5b",
}

# Default constraints
MAX_WIDTH = 2048
MAX_HEIGHT = 2048
MAX_FRAMES = 120
MIN_WIDTH = 256
MIN_HEIGHT = 256
MIN_FRAMES = 8

# Timeouts (seconds)
DEFAULT_TIMEOUT = 1800  # 30 minutes
POLL_INTERVAL = 5

# ---------------------------------------------------------------------------
# Modal Resources
# ---------------------------------------------------------------------------

image = (
    modal.Image.debian_slim()
    .apt_install(
        "python3.11-dev",
        "python3.11-venv",
        "ffmpeg",
        "curl",
        "git",
    )
    .pip_install(
        "torch>=2.2.0",
        "torchvision>=0.17.0",
        "diffusers>=0.27.0",
        "transformers>=4.38.0",
        "accelerate>=0.27.0",
        "einops>=0.7.0",
        "safetensors>=0.4.3",
        "imageio[ffmpeg]>=2.330",
        "numpy>=1.26.0",
        "boto3>=1.34.0",
        "pillow>=10.2.0",
    )
)

# Volume for persistent storage
volume = modal.Volume.from_name("wasteland-video-output", create_if_missing=True)

# ---------------------------------------------------------------------------
# Data Classes
# ---------------------------------------------------------------------------


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class VideoGenerationRequest:
    prompt: str
    negative_prompt: Optional[str] = None
    width: int = 1024
    height: int = 576
    num_frames: int = 24
    guidance_scale: float = 7.5
    seed: Optional[int] = None
    model_name: str = "stable-video-diffusion"
    output_prefix: str = ""
    s3_bucket: Optional[str] = None
    s3_key: Optional[str] = None

    def validate(self) -> None:
        if not self.prompt or not self.prompt.strip():
            raise ValueError("prompt must be a non-empty string")
        if not (MIN_WIDTH <= self.width <= MAX_WIDTH):
            raise ValueError(f"width must be between {MIN_WIDTH} and {MAX_WIDTH}")
        if not (MIN_HEIGHT <= self.height <= MAX_HEIGHT):
            raise ValueError(f"height must be between {MIN_HEIGHT} and {MAX_HEIGHT}")
        if not (MIN_FRAMES <= self.num_frames <= MAX_FRAMES):
            raise ValueError(f"num_frames must be between {MIN_FRAMES} and {MAX_FRAMES}")
        if not (1.0 <= self.guidance_scale <= 20.0):
            raise ValueError("guidance_scale must be between 1.0 and 20.0")


@dataclass
class VideoGenerationResult:
    job_id: str
    status: JobStatus
    video_url: Optional[str] = None
    preview_base64: Optional[str] = None
    error: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None
    created_at: Optional[str] = None
    completed_at: Optional[str] = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "job_id": self.job_id,
            "status": self.status.value,
            "video_url": self.video_url,
            "preview_base64": self.preview_base64,
            "error": self.error,
            "metadata": self.metadata,
            "created_at": self.created_at,
            "completed_at": self.completed_at,
        }

# ---------------------------------------------------------------------------
# Job Manager
# ---------------------------------------------------------------------------


class JobManager:
    """Manages async job lifecycle."""

    def __init__(self):
        self._jobs: dict[str, VideoGenerationResult] = {}

    def create_job(self, req: VideoGenerationRequest) -> str:
        job_id = f"vid_{uuid.uuid4().hex[:12]}"
        result = VideoGenerationResult(
            job_id=job_id,
            status=JobStatus.PENDING,
            metadata={
                "prompt": req.prompt,
                "model": req.model_name,
                "width": req.width,
                "height": req.height,
                "num_frames": req.num_frames,
            },
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        self._jobs[job_id] = result
        return job_id

    def update_job(self, job_id: str, **kwargs: Any) -> Optional[VideoGenerationResult]:
        if job_id in self._jobs:
            for key, value in kwargs.items():
                if hasattr(self._jobs[job_id], key):
                    setattr(self._jobs[job_id], key, value)
            return self._jobs[job_id]
        return None

    def get_job(self, job_id: str) -> Optional[VideoGenerationResult]:
        return self._jobs.get(job_id)


job_manager = JobManager()

# ---------------------------------------------------------------------------
# Modal Functions
# ---------------------------------------------------------------------------


app = modal.App("wasteland-video-gen")


@app.cls(
    image=image,
    gpu="A100",
    volumes={"/output": volume},
    timeout=DEFAULT_TIMEOUT,
    scaledown_window=300,
)
class VideoGenerator:
    """GPU-accelerated video generation class."""

    @modal.enter()
    def load_model(self):
        """Load the video generation model on container start."""
        import torch
        logger.info("Loading video generation model...")

        self.device = "cuda" if torch.cuda.is_available() else "cpu"

        from diffusers import DiffusionPipeline

        model_id = MODELS.get("stable-video-diffusion", MODELS["stable-video-diffusion"])
        logger.info(f"Loading model {model_id} on {self.device}")

        self.pipeline = DiffusionPipeline.from_pretrained(
            model_id,
            torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
            variant="fp16" if self.device == "cuda" else None,
        )
        self.pipeline.to(self.device)

        # Enable optimizations
        if hasattr(self.pipeline, "enable_attention_slicing"):
            self.pipeline.enable_attention_slicing()
        if hasattr(self.pipeline, "enable_model_cpu_offload"):
            self.pipeline.enable_model_cpu_offload()
        if hasattr(self.pipeline, "enable_vae_tiling"):
            self.pipeline.enable_vae_tiling()

        logger.info("Model loaded successfully")

    @modal.method()
    def generate(
        self,
        prompt: str,
        negative_prompt: Optional[str] = None,
        width: int = 1024,
        height: int = 576,
        num_frames: int = 24,
        guidance_scale: float = 7.5,
        seed: Optional[int] = None,
        output_path: Optional[str] = None,
    ) -> dict[str, Any]:
        """Generate video frames using the loaded model."""
        import base64
        import io

        import numpy as np
        import torch
        from PIL import Image

        logger.info(f"Generating video for prompt: {prompt[:50]}...")

        generator = torch.Generator(device=self.device)
        if seed is not None:
            generator.manual_seed(seed)

        try:
            with torch.autocast(self.device):
                output = self.pipeline(
                    prompt=prompt,
                    negative_prompt=negative_prompt,
                    width=width,
                    height=height,
                    num_frames=num_frames,
                    guidance_scale=guidance_scale,
                    generator=generator,
                    output_type="pil",
                )

            frames = output.frames if hasattr(output, "frames") else [output.images[0]]
            video_path = output_path or f"/output/{uuid.uuid4().hex}.mp4"

            # Save video
            self._save_video(frames, video_path)

            # Generate preview
            preview_b64 = self._generate_preview(frames[0])

            logger.info(f"Video generated at {video_path}")

            return {
                "status": "completed",
                "video_path": video_path,
                "preview_base64": preview_b64,
                "num_frames": len(frames),
            }

        except Exception as e:
            logger.error(f"Generation failed: {e}")
            raise

    def _save_video(self, frames: list, path: str) -> None:
        """Save frames as MP4 video."""
        import subprocess

        temp_dir = Path(path).parent
        temp_dir.mkdir(parents=True, exist_ok=True)

        # Save individual frames
        frame_paths = []
        for i, frame in enumerate(frames):
            frame_path = temp_dir / f"frame_{i:04d}.png"
            frame.save(frame_path)
            frame_paths.append(str(frame_path))

        # Encode video with ffmpeg
        cmd = [
            "ffmpeg",
            "-y",
            "-framerate", "24",
            "-i", str(temp_dir / "frame_%04d.png"),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-vf", "scale=1024:576",
            path,
        ]
        subprocess.run(cmd, capture_output=True, check=True)

    def _generate_preview(self, frame) -> str:
        """Generate base64 preview of first frame."""
        import base64
        import io

        from PIL import Image

        buffer = io.BytesIO()
        if isinstance(frame, np.ndarray):
            frame = Image.fromarray(frame.astype("uint8"))
        frame.save(buffer, format="JPEG", quality=80)
        return base64.b64encode(buffer.getvalue()).decode()


@app.function(
    image=image,
    volumes={"/output": volume},
    timeout=60,
)
def queue_video(
    prompt: str,
    negative_prompt: Optional[str] = None,
    width: int = 1024,
    height: int = 576,
    num_frames: int = 24,
    guidance_scale: float = 7.5,
    seed: Optional[int] = None,
    model_name: str = "stable-video-diffusion",
    job_id: Optional[str] = None,
) -> dict[str, Any]:
    """Queue a video generation job for async execution."""
    req = VideoGenerationRequest(
        prompt=prompt,
        negative_prompt=negative_prompt,
        width=width,
        height=height,
        num_frames=num_frames,
        guidance_scale=guidance_scale,
        seed=seed,
        model_name=model_name,
    )
    req.validate()

    if not job_id:
        job_id = job_manager.create_job(req)

    # Update status
    job_manager.update_job(job_id, status=JobStatus.RUNNING)

    try:
        generator = VideoGenerator()
        output_path = f"/output/{job_id}.mp4"

        result = generator.generate.local(
            prompt=prompt,
            negative_prompt=negative_prompt,
            width=width,
            height=height,
            num_frames=num_frames,
            guidance_scale=guidance_scale,
            seed=seed,
            output_path=output_path,
        )

        # Commit to volume
        volume.commit()

        job_manager.update_job(
            job_id,
            status=JobStatus.COMPLETED,
            video_url=f"modal://output/{job_id}.mp4",
            preview_base64=result.get("preview_base64"),
            completed_at=datetime.now(timezone.utc).isoformat(),
        )

        return job_manager.get_job(job_id).to_dict()

    except Exception as e:
        logger.error(f"Job {job_id} failed: {e}")
        job_manager.update_job(
            job_id,
            status=JobStatus.FAILED,
            error=str(e),
            completed_at=datetime.now(timezone.utc).isoformat(),
        )
        raise


@app.function(image=image, timeout=30)
def get_job_status(job_id: str) -> dict[str, Any]:
    """Get the current status of a job."""
    job = job_manager.get_job(job_id)
    if not job:
        return {"error": "Job not found", "job_id": job_id}
    return job.to_dict()


@app.function(image=image, timeout=30)
def list_active_jobs() -> list[dict[str, Any]]:
    """List all active jobs."""
    return [job.to_dict() for job in job_manager._jobs.values()]

# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Modal Video Generation Application"
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Queue command
    queue_parser = subparsers.add_parser("queue", help="Queue a video generation")
    queue_parser.add_argument("prompt", help="Video generation prompt")
    queue_parser.add_argument("--negative-prompt", default=None)
    queue_parser.add_argument("--width", type=int, default=1024)
    queue_parser.add_argument("--height", type=int, default=576)
    queue_parser.add_argument("--num-frames", type=int, default=24)
    queue_parser.add_argument("--guidance-scale", type=float, default=7.5)
    queue_parser.add_argument("--seed", type=int, default=None)
    queue_parser.add_argument("--model", default="stable-video-diffusion")

    # Status command
    status_parser = subparsers.add_parser("status", help="Check job status")
    status_parser.add_argument("job_id", help="Job ID to check")

    # List command
    subparsers.add_parser("list", help="List active jobs")

    args = parser.parse_args()

    if args.command == "queue":
        result = queue_video.local(
            prompt=args.prompt,
            negative_prompt=args.negative_prompt,
            width=args.width,
            height=args.height,
            num_frames=args.num_frames,
            guidance_scale=args.guidance_scale,
            seed=args.seed,
            model_name=args.model,
        )
        print(json.dumps(result, indent=2))
    elif args.command == "status":
        result = get_job_status.local(job_id=args.job_id)
        print(json.dumps(result, indent=2))
    elif args.command == "list":
        for job in list_active_jobs.local():
            print(json.dumps(job))