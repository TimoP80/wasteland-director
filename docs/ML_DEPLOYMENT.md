# ML CI/CD Deployment Pipeline

Robust, automated CI/CD pipeline for machine learning model deployment.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ Data Source │────▶│  Monitoring   │────▶│ Trigger      │────▶│ Training      │
│  (S3, DB)   │     │ (Prometheus) │     │ (K8s CronJob)│     │ Pipeline      │
└─────────────┘     └──────────────┘     └──────────────┘     └───────┬──────┘
                                                                       │
                                                                       ▼
┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ Metrics     │◀───▶│ Model        │◀───▶│ Evaluation   │◀───▶│ Model         │
│ (F1, RMSE,  │     │ Registry     │     │ (F1, RMSE,    │     │ Registry      │
│ Latency)    │     │ (Versions)   │     │ Latency)      │     │ (Versions)    │
└─────────────┘     └───────┬──────┘     └──────────────┘     └───────┬──────┘
                            │                                          │
                            ▼                                          ▼
                   ┌──────────────┐                             ┌──────────────┐
                   │ Deployment   │◀────────────────────────────│ Deployment   │
                   │ (Blue/Green) │   Artifact URI               │ (Canary)     │
                   └───────┬──────┘                             └──────────────┘
                           │
                           ▼
                   ┌──────────────┐
                   │ Kubernetes   │
                   │ Service      │
                   └──────────────┘
```

## Components

### 1. Model Registry (`ml_deploy/registry`)
- Semantic versioning for models
- Metadata tracking (metrics, parameters, artifacts)
- Stage management (staging, production, archived)
- Artifact storage integration (S3, GCS, local)

### 2. Training Pipeline (`ml_deploy/training`)
- Automated training triggered by data drift or new data
- `DataDriftDetector` using Kolmogorov-Smirnov test
- `MetricsEvaluator` for F1, RMSE, latency
- Kubernetes job orchestration

### 3. Deployment Strategies (`ml_deploy/deployment`)
- **Blue-Green**: Full environment swap
  - Zero downtime
  - Instant rollback capability
- **Canary**: Gradual traffic shift
  - Automatic rollback on performance degradation
  - Configurable traffic percentages

### 4. Monitoring (`ml_deploy/monitoring`)
- Real-time performance tracking
- Prometheus/Grafana integration
- Automated retraining triggers
- Alert callbacks for degradation events

## Usage

### Register a Model

```python
from src.lib.python.ml_deploy import ModelRegistry, get_registry

registry = get_registry()
version = registry.register_model(
    name="wasteland_classifier",
    artifact_path="models/classifier/v1.pkl",
    metrics={"f1": 0.95, "accuracy": 0.92, "latency_ms": 45.0},
    parameters={"learning_rate": 0.001},
    tags=["production", "v1"],
)
```

### Trigger Training

```python
from src.lib.python.ml_deploy import TrainingPipeline, TrainingConfig, TriggerType

config = TrainingConfig(
    model_name="wasteland_classifier",
    dataset_path="data/latest.csv",
    trigger_type=TriggerType.DATA_DRIFT,
)
pipeline = TrainingPipeline(model_factory, registry)
result = await pipeline.run_training(config)
```

### Deploy Model

```python
from src.lib.python.ml_deploy import DeploymentManager, DeploymentConfig, DeploymentStrategy

config = DeploymentConfig(
    strategy=DeploymentStrategy.BLUE_GREEN,
    service_name="wasteland_classifier",
    model_name="wasteland_classifier",
    model_version="2.1.0",
    artifact_path="models/classifier/v2.pkl",
)
manager = DeploymentManager()
result = await manager.deploy(config)
```

### Monitor for Decay

```python
from src.lib.python.ml_deploy import ModelMonitor, AutomatedRetrainingTrigger

monitor = ModelMonitor("wasteland_classifier", "2.1.0")
trigger = AutomatedRetrainingTrigger(registry, pipeline)
monitor.register_callback(trigger.handle_alert)
await monitor.start_monitoring(interval=60)
```

## CI/CD Pipeline

### GitHub Actions Workflow

```yaml
# .github/workflows/ml-cicd.yaml
on:
  push:
    branches: [main]
    paths: ['src/lib/python/ml_deploy/**']

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - Build Docker image
      - Run tests
      - Push to GCR

  train:
    needs: build
    steps:
      - Submit K8s training job
      - Wait for completion

  evaluate:
    needs: train
    steps:
      - Compare metrics
      - Check performance thresholds

  deploy:
    needs: evaluate
    steps:
      - Deploy via blue-green
      - Health checks
```

### Kubernetes Manifests

```bash
# Deploy training infrastructure
kubectl apply -f k8s/ml-training.yaml

# Deploy model service
helm upgrade --install wasteland-classifier \
  k8s/model-deployment.yaml \
  --set MODEL_NAME=wasteland_classifier \
  --set VERSION=v2.1.0
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MODEL_REGISTRY_PATH` | Path to registry storage | `./model_registry` |
| `MLFLOW_TRACKING_URI` | MLflow tracking server | `localhost:5000` |
| `PROMETHEUS_URL` | Prometheus endpoint | `http://localhost:9090` |
| `ACCURACY_THRESHOLD` | Min accuracy threshold | `0.90` |
| `LATENCY_THRESHOLD` | Max latency ms | `100.0` |

## Quality Gates

1. **Training**: Model must achieve minimum metrics on validation set
2. **Evaluation**: F1-score, RMSE, and latency checked
3. **Deployment**: Health checks before traffic switch
4. **Monitoring**: Automatic rollback on performance drop

## Rollback Procedures

### Manual Rollback

```bash
python -m ml_deploy.deployment rollback <deployment_id>
```

### Automatic Rollback

Triggered when:
- Accuracy drops below 80% of baseline
- Error rate exceeds threshold
- Latency exceeds 2x baseline