#!/usr/bin/env python3
"""
ML Deployment Framework
=======================

Complete CI/CD pipeline for ML model deployment.

Components:
- Model Registry: Version control and metadata management
- Training Pipeline: Automated training with drift detection
- Deployment: Blue-Green and Canary strategies
- Monitoring: Real-time decay detection and retraining triggers
"""

from __future__ import annotations

from .registry import (
    ModelRegistry,
    ModelVersion,
    ModelStage,
    ArtifactStore,
    LocalArtifactStore,
    get_registry,
)
from .training import (
    TrainingPipeline,
    TrainingConfig,
    TrainingResult,
    DataDriftDetector,
    MetricsEvaluator,
    TriggerType,
)
from .deployment import (
    DeploymentManager,
    DeploymentStrategy,
    DeploymentConfig,
    DeploymentResult,
    BlueGreenDeployment,
    CanaryDeployment,
)
from .monitoring import (
    ModelMonitor,
    AutomatedRetrainingTrigger,
    Alert,
    DegradationType,
    PrometheusExporter,
)

__all__ = [
    # Registry
    "ModelRegistry",
    "ModelVersion",
    "ModelStage",
    "ArtifactStore",
    "LocalArtifactStore",
    "get_registry",
    # Training
    "TrainingPipeline",
    "TrainingConfig",
    "TrainingResult",
    "DataDriftDetector",
    "MetricsEvaluator",
    "TriggerType",
    # Deployment
    "DeploymentManager",
    "DeploymentStrategy",
    "DeploymentConfig",
    "DeploymentResult",
    "BlueGreenDeployment",
    "CanaryDeployment",
    # Monitoring
    "ModelMonitor",
    "AutomatedRetrainingTrigger",
    "Alert",
    "DegradationType",
    "PrometheusExporter",
]