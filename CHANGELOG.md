# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added - 2026-05-12

#### ML CI/CD Deployment Pipeline
- **Model Registry**: Semantic versioning for ML models with stage management (staging/production/archived)
- **Training Pipeline**: Automated training triggered by data drift or new data with KS-test drift detection
- **Deployment Strategies**: Blue-Green and Canary deployment patterns with zero-downtime support
- **Monitoring**: Real-time performance monitoring with automated retraining triggers
- **CI/CD**: GitHub Actions workflow with Docker/Kubernetes integration

#### LLM Integration Framework
- **Prompt Wizardry**: Recursive intent decomposition and multi-strategy prompt optimization
- **Script Refinement**: Quality evaluation across 6 dimensions (structural integrity, stylistic consistency, logical flow, clarity, creativity, technical accuracy)
- **Agentic Workflow**: Self-evaluation feedback loops and semantic search for context maintenance

#### Modal Video Generation
- GPU-accelerated video generation with A100/H100 support
- Async task queue via Modal Functions
- S3/Modal Volumes integration for cloud storage

### Changed
- Updated `server.ts` with Modal video generation endpoints (`/api/generate-video/modal`, `/api/modal/status/:jobId`)

### Documentation
- Added `docs/ML_DEPLOYMENT.md` - ML deployment pipeline documentation
- Added `docs/LLM_FRAMEWORK.md` - LLM framework documentation
- Added `docs/MODAL_VIDEO_GEN.md` - Modal video generation documentation

### Files Created
- `src/lib/python/ml_deploy/` - ML deployment framework (registry, training, deployment, monitoring)
- `src/lib/python/llm_framework.py` - LLM integration framework
- `src/lib/python/client.py` - Modal video generation client
- `src/lib/python/storage.py` - Cloud storage integration
- `Dockerfile.ml` - Docker image for ML training/deployment
- `k8s/ml-training.yaml` - Kubernetes training manifests
- `k8s/model-deployment.yaml` - Model deployment templates
- `.github/workflows/ml-cicd.yaml` - CI/CD pipeline configuration