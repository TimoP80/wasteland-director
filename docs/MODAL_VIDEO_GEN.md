# Modal Video Generation System

A production-ready asynchronous video rendering architecture on the Modal platform.

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Client API    │────▶│ Queue Manager   │────▶│ GPU Workers     │
│  (server.ts)    │     │ (modal_app.py)  │     │ (VideoGenerator)│
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Cloud Storage   │◀───▶│  Modal Volumes  │◀───▶│  GPU Memory     │
│   (S3/Modal)    │     │  (/output)      │     │  Management     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## Components

### 1. Modal Application (`modal_app.py`)
- GPU-accelerated video generation using A100/H100
- Containerized environment with CUDA drivers
- Memory-optimized inference pipeline
- Async task queue via Modal Functions

### 2. Client Library (`client.py`)
- Job submission and status polling
- Batch processing with concurrency limits
- Retry logic with exponential backoff
- Webhook callback support

### 3. Storage Integration (`storage.py`)
- S3 multipart upload for large videos
- Modal Volumes mounting
- Pre-signed URL generation
- Presigned URL for secure downloads

## Quick Start

### Deploy to Modal

```bash
# Set environment variables
export MODAL_TOKEN_ID="your-token-id"
export MODAL_TOKEN_SECRET="your-token-secret"
export AWS_ACCESS_KEY_ID="your-aws-key"
export AWS_SECRET_ACCESS_KEY="your-aws-secret"

# Deploy the application
modal deploy src/lib/python/modal_app.py
```

### CLI Usage

```bash
# Queue a video generation
python -m src.lib.python.modal_app queue "A post-apocalyptic wasteland" \
  --num-frames 48 \
  --width 1024 \
  --height 576

# Check job status
python -m src.lib.python.modal_app status <job_id>

# List active jobs
python -m src.lib.python.modal_app list
```

### Client Library

```python
from src.lib.python.client import VideoClient, VideoRequest

client = VideoClient()

# Submit job
job_id = client.generate_video(VideoRequest(
    prompt="A post-apocalyptic wasteland with ruins...",
    num_frames=48,
    width=1024,
    height=576,
))

# Wait for completion
result = client.wait_for_completion(job_id, timeout=600)
print(f"Video URL: {result.video_url}")
```

### HTTP API

```bash
# Queue generation
curl -X POST http://localhost:3000/api/generate-video/modal \
  -H "Content-Type: application/json" \
  -d '{"prompt": "A post-apocalyptic wasteland", "num_frames": 48}'

# Check status
curl http://localhost:3000/api/modal/status/<job_id>
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MODAL_TOKEN_ID` | Modal authentication token ID | - |
| `MODAL_TOKEN_SECRET` | Modal authentication token secret | - |
| `AWS_ACCESS_KEY_ID` | AWS access key for S3 | - |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key for S3 | - |
| `WEBHOOK_SECRET` | Secret for webhook verification | - |
| `MODAL_VIDEO_GEN_LOCAL_FALLBACK` | Enable local stub mode | 0 |

### Request Parameters

| Parameter | Type | Range | Default | Description |
|-----------|------|-------|---------|-------------|
| `prompt` | string | - | - | Positive prompt (required) |
| `negative_prompt` | string | - | - | Things to avoid |
| `width` | int | 256-2048 | 1024 | Frame width |
| `height` | int | 256-2048 | 576 | Frame height |
| `num_frames` | int | 8-120 | 24 | Number of frames |
| `guidance_scale` | float | 1.0-20.0 | 7.5 | Guidance scale |
| `seed` | int | 0-2^32-1 | random | Random seed |
| `model_name` | string | - | stable-video-diffusion | Model to use |

## Supported Models

| Model | Description |
|-------|-------------|
| `stable-video-diffusion` | Stability AI SVD (default) |
| `cogvideox` | THUDM CogVideoX-5b |

## Error Handling

The system provides comprehensive error handling:

- Input validation with descriptive errors
- GPU OOM fallback to CPU (with warning)
- Automatic retry on transient failures
- Structured logging for debugging
- Webhook notifications on completion/failure

## Monitoring

```bash
# View Modal logs
modal logs wasteland-video-gen

# Check job status
modal queue list
```

## Cost Optimization

- Container idle timeout: 5 minutes
- GPU memory optimization enabled
- Attention slicing for large frames
- VAE tiling for high resolution

## Security

- Presigned URLs for secure downloads
- Webhook signature verification
- Modal token-based authentication
- No secrets in code

## License

MIT