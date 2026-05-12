#!/usr/bin/env python3
"""
Wasteland Director — Modal Video Generation Module
====================================================
Generates cinematic post-apocalyptic video clips using Modal's built-in
video generation capabilities. Operates in a sandboxed Linux environment
on Modal's infrastructure.

Usage:
    from src.lib.python.modal_video_gen import modal_video_gen

    # Direct invocation
    result = modal_video_gen(
        positive_prompt="A lone scavenger walks through a ruined city...",
        negative_prompt="blurry, low quality",
        width=1024,
        height=576,
        num_frames=24,
        guidance_scale=7.5,
        seed=42,
    )
    print(result)  # Prints JSON with status, URL, and metadata

CLI:
    python -m src.lib.python.modal_video_gen --prompt "..." [options]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Constants & defaults
# ---------------------------------------------------------------------------

DEFAULT_WIDTH: int = 1024
DEFAULT_HEIGHT: int = 576
DEFAULT_NUM_FRAMES: int = 24
DEFAULT_GUIDANCE_SCALE: float = 7.5
DEFAULT_SEED: int = 42
DEFAULT_MODEL: str = "wasteland-v1"
DEFAULT_OUTPUT_DIR: str = "/tmp/wasteland-videos"

# Fallback when no Modal sandbox is available (local dev / CI)
LOCAL_FALLBACK: bool = os.environ.get("MODAL_VIDEO_GEN_LOCAL_FALLBACK", "0") == "1"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _sha256_short(text: str) -> str:
    """Return the first 12 hex characters of the SHA-256 hash of *text*."""
    return hashlib.sha256(text.encode()).hexdigest()[:12]


def _now_iso() -> str:
    """Return the current UTC time as an ISO-8601 string."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _validate_range(value: Any, min_val: int | float, max_val: int | float, name: str) -> None:
    """Raise ValueError if *value* is outside the inclusive range."""
    if not (min_val <= value <= max_val):
        raise ValueError(f"{name} must be between {min_val} and {max_val}, got {value}")


# ---------------------------------------------------------------------------
# Modal sandbox stubs (for local development & CI)
# ---------------------------------------------------------------------------


class _ModalImage:
    """Minimal stub matching Modal's Image API for local dev."""

    @staticmethod
    def _dockerfile_packages() -> list[str]:
        return [
            "python3.11",
            "python3.11-dev",
            "python3.11-venv",
            "build-essential",
            "ffmpeg",
            "curl",
        ]

    @staticmethod
    def _pip_packages() -> list[str]:
        return [
            "torch>=2.2.0",
            "torchvision>=0.17.0",
            "diffusers>=0.27.0",
            "transformers>=4.38.0",
            "accelerate>=0.27.0",
            "einops>=0.7.0",
            "safetensors>=0.4.3",
            "imageio[ffmpeg]>=2.33.0",
            "numpy>=1.26.0",
        ]


class _ModalVolume:
    """Minimal stub matching Modal's Volume API for local dev."""

    def __init__(self, name: str) -> None:
        self.name = name
        self._files: dict[str, bytes] = {}

    def persist(self) -> None:
        """Persist volume (no-op in local stub)."""

    def get_paths(self, remote_glob: str) -> list[str]:
        """Return matched local paths (stubbed as empty list)."""
        return []

    def put(self, local_path: str | Path, remote_path: str) -> None:
        """Stage a file for upload (no-op in local stub)."""


class _ModalSandbox:
    """
    Minimal stub matching Modal's Sandbox API for local development.

    In production on Modal's infrastructure, this would dispatch work to
    a remote Linux container.  When ``LOCAL_FALLBACK=1`` or Modal is not
    available, execution stays local and a stub result is returned.
    """

    def __init__(
        self,
        image: _ModalImage | None = None,
        volumes: list[_ModalVolume] | None = None,
        timeout: int = 600,
    ) -> None:
        self.image = image
        self.volumes = volumes or []
        self.timeout = timeout
        self._call_args: dict[str, Any] | None = None

    @staticmethod
    def create(
        image: _ModalImage | None = None,
        volumes: list[_ModalVolume] | None = None,
        timeout: int = 600,
    ) -> _ModalSandbox:
        return _ModalSandbox(image=image, volumes=volumes, timeout=timeout)

    def call(self, fn: callable, *args: Any, **kwargs: Any) -> Any:
        self._call_args = {"args": args, "kwargs": kwargs}
        if LOCAL_FALLBACK:
            return fn(*args, **kwargs)
        try:
            import modal  # type: ignore[import-untyped]
            app = modal.App("wasteland-video-gen")
            _modal_image = (self.image or _ModalImage())
            @app.function(
                image=modal.Image.debian_slim()
                .apt_install(*_ModalImage._dockerfile_packages())
                .pip_install(*_ModalImage._pip_packages()),
                volumes={vol.name: vol for vol in (volumes or [])} if volumes else {},
                timeout=timeout,
            )
            def _remote_fn(*a: Any, **kw: Any) -> Any:
                return fn(*a, **kw)
            result = _remote_fn.remote(*args, **kwargs)
            return result
        except ImportError:
            print(
                "[modal_video_gen] Modal package not found; "
                "set MODAL_VIDEO_GEN_LOCAL_FALLBACK=1 to run locally.",
                file=sys.stderr,
            )
            raise


# ---------------------------------------------------------------------------
# Core video-generation logic (runs inside the Modal sandbox)
# ---------------------------------------------------------------------------


def _build_pipeline(model_name: str = DEFAULT_MODEL) -> Any:
    from diffusers import DiffusionPipeline  # type: ignore[import-untyped]
    import torch  # type: ignore[import-untyped]
    pipeline = DiffusionPipeline.from_pretrained(
        model_name,
        torch_dtype=torch.float16,
        variant="fp16" if torch.cuda.is_available() else None,
    )
    if torch.cuda.is_available():
        pipeline.to("cuda")
    else:
        pipeline.to("cpu")
    return pipeline


def _generate_video_frames(
    positive_prompt: str,
    negative_prompt: str | None,
    width: int,
    height: int,
    num_frames: int,
    guidance_scale: float,
    seed: int,
    model_name: str,
) -> dict[str, Any]:
    import base64
    import io
    try:
        import torch  # type: ignore[import-untyped]
    except ImportError:
        return {
            "status": "STUB",
            "message": "torch not available; returning metadata-only stub",
            "metadata": {
                "positive_prompt": positive_prompt,
                "negative_prompt": negative_prompt,
                "width": width,
                "height": height,
                "num_frames": num_frames,
                "guidance_scale": guidance_scale,
                "seed": seed,
                "model": model_name,
            },
        }
    from diffusers import DiffusionPipeline  # type: ignore[import-untyped]
    generator = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu")
    if seed is not None:
        generator.manual_seed(seed)
    pipeline = _build_pipeline(model_name=model_name)
    output = pipeline(
        prompt=positive_prompt,
        negative_prompt=negative_prompt,
        width=width,
        height=height,
        num_frames=num_frames,
        guidance_scale=guidance_scale,
        generator=generator,
        output_type="np" if hasattr(pipeline, "output_type") else "pil",
    )
    frames = output.frames if hasattr(output, "frames") else [output]
    try:
        from PIL import Image  # type: ignore[import-untyped]
        if isinstance(frames[0], str):
            preview_img = Image.open(frames[0])
        elif hasattr(frames[0], "save"):
            preview_img = frames[0]
        else:
            import numpy as np  # type: ignore[import-untyped]
            preview_img = Image.fromarray(frames[0].astype("uint8"))
        buffer = io.BytesIO()
        preview_img.save(buffer, format="PNG")
        preview_b64 = base64.b64encode(buffer.getvalue()).decode()
    except Exception:
        preview_b64 = ""
    return {
        "status": "COMPLETED",
        "preview_base64": preview_b64,
        "frames_generated": len(frames),
    }


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def modal_video_gen(
    positive_prompt: str,
    negative_prompt: str | None = None,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    num_frames: int = DEFAULT_NUM_FRAMES,
    guidance_scale: float = DEFAULT_GUIDANCE_SCALE,
    seed: int = DEFAULT_SEED,
    model_name: str = DEFAULT_MODEL,
    output_dir: str = DEFAULT_OUTPUT_DIR,
    save_to_volume: bool = False,
    volume_name: str = "wasteland-video-output",
) -> str:
    _validate_range(width, 256, 2048, "width")
    _validate_range(height, 256, 2048, "height")
    _validate_range(num_frames, 8, 120, "num_frames")
    _validate_range(guidance_scale, 1.0, 20.0, "guidance_scale")
    _validate_range(seed, 0, 2**32 - 1, "seed")
    if not positive_prompt or not positive_prompt.strip():
        raise ValueError("positive_prompt must be a non-empty string")
    volume = None
    volume_ref = None
    if save_to_volume:
        try:
            import modal  # type: ignore[import-untyped]
            volume = _ModalVolume(name=volume_name)
        except ImportError:
            print(
                f"[modal_video_gen] Modal not installed - ignoring save_to_volume={save_to_volume}",
                file=sys.stderr,
            )
    image = _ModalImage()
    sandbox = _ModalSandbox.create(image=image, volumes=[volume] if volume else None, timeout=600)
    result: dict[str, Any] = sandbox.call(
        _generate_video_frames,
        positive_prompt=positive_prompt,
        negative_prompt=negative_prompt,
        width=width,
        height=height,
        num_frames=num_frames,
        guidance_scale=guidance_scale,
        seed=seed,
        model_name=model_name,
    )
    response: dict[str, Any] = {
        "status": result.get("status", "UNKNOWN"),
        "timestamp": _now_iso(),
        "prompt": positive_prompt,
        "negative_prompt": negative_prompt,
        "width": width,
        "height": height,
        "num_frames": num_frames,
        "guidance_scale": guidance_scale,
        "seed": seed,
        "model": model_name,
        "frames_generated": result.get("frames_generated", 0),
        "preview_base64": result.get("preview_base64", ""),
    }
    if "video_url" in result:
        response["video_url"] = result["video_url"]
    if result.get("status") == "STUB":
        response["message"] = result.get("message", "Stub mode - no video was rendered")
    return json.dumps(response, indent=2)


# ---------------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------------


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Generate cinematic post-apocalyptic video clips via Modal.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("prompt", nargs="?", default=None, help="Positive prompt describing the desired video scene")
    parser.add_argument("--negative-prompt", type=str, default=None, help="Things to avoid in the generation")
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH, help=f"Frame width (default: {DEFAULT_WIDTH})")
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT, help=f"Frame height (default: {DEFAULT_HEIGHT})")
    parser.add_argument("--num-frames", type=int, default=DEFAULT_NUM_FRAMES, help=f"Number of frames (default: {DEFAULT_NUM_FRAMES})")
    parser.add_argument("--guidance-scale", type=float, default=DEFAULT_GUIDANCE_SCALE, help=f"Guidance scale (default: {DEFAULT_GUIDANCE_SCALE})")
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED, help=f"Seed (default: {DEFAULT_SEED})")
    parser.add_argument("--model", type=str, default=DEFAULT_MODEL, help=f"Model name (default: {DEFAULT_MODEL})")
    parser.add_argument("--output-dir", type=str, default=DEFAULT_OUTPUT_DIR, help=f"Local output directory (default: {DEFAULT_OUTPUT_DIR})")
    parser.add_argument("--save-to-volume", action="store_true", help="Persist result to a Modal Volume")
    parser.add_argument("--volume-name", type=str, default="wasteland-video-output", help="Modal Volume name (default: 'wasteland-video-output')")
    parser.add_argument("--local-fallback", action="store_true", help="Force local execution instead of Modal sandbox")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    prompt = args.prompt
    if not prompt:
        if not sys.stdin.isatty():
            prompt = sys.stdin.read().strip()
        if not prompt:
            parser.error("prompt is required (pass as argument or via stdin)")
    if args.local_fallback:
        os.environ["MODAL_VIDEO_GEN_LOCAL_FALLBACK"] = "1"
    result_json = modal_video_gen(
        positive_prompt=prompt,
        negative_prompt=args.negative_prompt,
        width=args.width,
        height=args.height,
        num_frames=args.num_frames,
        guidance_scale=args.guidance_scale,
        seed=args.seed,
        model_name=args.model,
        output_dir=args.output_dir,
        save_to_volume=args.save_to_volume,
        volume_name=args.volume_name,
    )
    print(result_json)
    return 0


if __name__ == "__main__":
    sys.exit(main())