#!/usr/bin/env python3
"""
ML Training Pipeline - Automated Training and Drift Detection
==============================================================

Features:
- Automated training triggered by data drift or new data
- Integration with model registry for versioning
- Performance metric evaluation (F1, RMSE, latency)
- Kubernetes job orchestration
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import subprocess
import tempfile
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Optional, Protocol

import numpy as np

logger = logging.getLogger("ml-training")

# ---------------------------------------------------------------------------
# Protocols
# ---------------------------------------------------------------------------


class DatasetProtocol(Protocol):
    def load(self) -> tuple[np.ndarray, np.ndarray]: ...
    def get_schema(self) -> dict[str, Any]: ...


class ModelProtocol(Protocol):
    def fit(self, X: np.ndarray, y: np.ndarray) -> "ModelProtocol": ...
    def predict(self, X: np.ndarray) -> np.ndarray: ...
    def save(self, path: str) -> None: ...
    def load(self, path: str) -> "ModelProtocol": ...


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------


class TriggerType(Enum):
    SCHEDULED = "scheduled"
    DATA_DRIFT = "data_drift"
    NEW_DATA = "new_data"
    PERFORMANCE_DROP = "performance_drop"


class MetricType(Enum):
    F1 = "f1"
    ACCURACY = "accuracy"
    RMSE = "rmse"
    MAE = "mae"
    LATENCY = "latency"


# ---------------------------------------------------------------------------
# Data Classes
# ---------------------------------------------------------------------------


@dataclass
class TrainingConfig:
    model_name: str
    experiment_name: str
    dataset_path: str
    validation_path: Optional[str] = None
    hyperparameters: dict[str, Any] = None
    timeout_seconds: int = 3600
    trigger_type: TriggerType = TriggerType.SCHEDULED
    run_id: Optional[str] = None


@dataclass
class TrainingResult:
    run_id: str
    model_name: str
    version: str
    metrics: dict[str, float]
    artifact_path: str
    duration_seconds: float
    triggered_by: TriggerType
    drift_detected: Optional[bool] = None
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


@dataclass
class DriftDetectionResult:
    drift_detected: bool
    p_value: float
    statistic: float
    threshold: float
    feature_drift: dict[str, bool]


# ---------------------------------------------------------------------------
# Drift Detection
# ---------------------------------------------------------------------------


class DataDriftDetector:
    """Detects data drift using statistical methods."""

    def __init__(self, threshold: float = 0.05):
        self.threshold = threshold

    def detect_drift(
        self,
        reference: np.ndarray,
        current: np.ndarray,
        feature_names: Optional[list[str]] = None,
    ) -> DriftDetectionResult:
        """Detect drift between reference and current data using Kolmogorov-Smirnov test."""
        from scipy import stats

        if reference.shape[1] != current.shape[1]:
            raise ValueError("Feature dimensions must match")

        feature_drift = {}
        p_values = []

        for i in range(reference.shape[1]):
            col_ref = reference[:, i]
            col_cur = current[:, i]
            statistic, p_value = stats.ks_2samp(col_ref, col_cur)
            p_values.append(p_value)
            if feature_names:
                feature_drift[feature_names[i]] = p_value < self.threshold

        min_p_value = min(p_values)
        drift_detected = min_p_value < self.threshold

        return DriftDetectionResult(
            drift_detected=drift_detected,
            p_value=min_p_value,
            statistic=min(p_values),
            threshold=self.threshold,
            feature_drift=feature_drift,
        )


# ---------------------------------------------------------------------------
# Metrics Evaluation
# ---------------------------------------------------------------------------


class MetricsEvaluator:
    """Evaluates model performance metrics."""

    @staticmethod
    def calculate_metrics(
        y_true: np.ndarray,
        y_pred: np.ndarray,
        metric_types: list[MetricType] = None,
    ) -> dict[str, float]:
        """Calculate evaluation metrics."""
        metrics = {}
        metric_types = metric_types or list(MetricType)

        from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, mean_squared_error

        if MetricType.ACCURACY in metric_types:
            metrics["accuracy"] = accuracy_score(y_true, y_pred)
        if MetricType.F1 in metric_types:
            metrics["f1"] = f1_score(y_true, y_pred, average="weighted")
        if MetricType.RMSE in metric_types:
            metrics["rmse"] = np.sqrt(mean_squared_error(y_true, y_pred))
        if MetricType.MAE in metric_types:
            metrics["mae"] = mean_absolute_error(y_true, y_pred)

        return metrics

    @staticmethod
    def measure_latency(model: ModelProtocol, X: np.ndarray, n_runs: int = 10) -> float:
        """Measure model inference latency in milliseconds."""
        times = []
        for _ in range(n_runs):
            start = time.perf_counter()
            _ = model.predict(X[:100] if len(X) > 100 else X)
            end = time.perf_counter()
            times.append((end - start) * 1000)
        return float(np.mean(times))


# ---------------------------------------------------------------------------
# Training Pipeline
# ---------------------------------------------------------------------------


class TrainingPipeline:
    """Orchestrates model training with drift detection and evaluation."""

    def __init__(
        self,
        model_factory: callable,
        registry,
        drift_detector: Optional[DataDriftDetector] = None,
    ):
        self.model_factory = model_factory
        self.registry = registry
        self.drift_detector = drift_detector or DataDriftDetector()
        self.evaluator = MetricsEvaluator()

    async def run_training(self, config: TrainingConfig) -> TrainingResult:
        """Execute training pipeline."""
        start_time = time.time()
        run_id = config.run_id or f"run_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"

        logger.info(f"Starting training run {run_id} for {config.model_name}")

        # Load data
        X_train, y_train = self._load_data(config.dataset_path)
        X_val, y_val = self._load_data(config.validation_path) if config.validation_path else (X_train, y_train)

        # Drift detection
        drift_result = None
        if config.trigger_type == TriggerType.NEW_DATA:
            # Compare with reference data
            reference_path = config.dataset_path.replace("new_", "")
            if Path(reference_path).exists():
                X_ref, _ = self._load_data(reference_path)
                drift_result = self.drift_detector.detect_drift(
                    X_ref, X_train,
                    feature_names=[f"feature_{i}" for i in range(X_train.shape[1])],
                )
                logger.info(f"Drift detected: {drift_result.drift_detected}")

        # Train model
        model = self.model_factory(config.hyperparameters or {})
        model.fit(X_train, y_train)

        # Evaluate
        y_pred = model.predict(X_val)
        metrics = self.evaluator.calculate_metrics(y_val, y_pred)
        metrics["latency_ms"] = self.evaluator.measure_latency(model, X_val)

        # Save model
        artifact_path = f"models/{config.model_name}/{run_id}.pkl"
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir) / f"{config.model_name}.pkl"
            model.save(str(tmp_path))
            self.registry.artifact_store.upload(str(tmp_path), artifact_path)

        # Register model
        version = self.registry.register_model(
            name=config.model_name,
            artifact_path=artifact_path,
            metrics=metrics,
            parameters=config.hyperparameters,
            run_id=run_id,
        )

        duration = time.time() - start_time

        result = TrainingResult(
            run_id=run_id,
            model_name=config.model_name,
            version=version.version,
            metrics=metrics,
            artifact_path=artifact_path,
            duration_seconds=duration,
            triggered_by=config.trigger_type,
            drift_detected=drift_result.drift_detected if drift_result else None,
        )

        logger.info(f"Training completed: {result.model_name}:{version.version} "
                    f"(duration: {duration:.2f}s, f1: {metrics.get('f1', 0):.3f})")

        return result

    def _load_data(self, path: str) -> tuple[np.ndarray, np.ndarray]:
        """Load data from file."""
        import pandas as pd
        df = pd.read_csv(path)
        X = df.iloc[:, :-1].values
        y = df.iloc[:, -1].values
        return X, y


# ---------------------------------------------------------------------------
# Kubernetes Training Job
# ---------------------------------------------------------------------------


class K8sTrainingJob:
    """Manages training jobs on Kubernetes."""

    def __init__(self, namespace: str = "ml-training"):
        self.namespace = namespace

    def submit_job(
        self,
        job_name: str,
        image: str,
        config: TrainingConfig,
        resources: Optional[dict] = None,
    ) -> str:
        """Submit a training job to Kubernetes."""
        job_manifest = {
            "apiVersion": "batch/v1",
            "kind": "Job",
            "metadata": {"name": job_name, "namespace": self.namespace},
            "spec": {
                "template": {
                    "spec": {
                        "containers": [{
                            "name": "trainer",
                            "image": image,
                            "env": [
                                {"name": "MODEL_NAME", "value": config.model_name},
                                {"name": "DATASET_PATH", "value": config.dataset_path},
                                {"name": "RUN_ID", "value": config.run_id or ""},
                            ],
                            "resources": resources or {"limits": {"cpu": "2", "memory": "4Gi"}},
                        }],
                        "restartPolicy": "Never",
                    }
                }
            }
        }

        # Use kubectl or k8s API client
        cmd = ["kubectl", "apply", "-f", "-"]
        process = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        stdout, stderr = process.communicate(input=json.dumps(job_manifest).encode())

        if process.returncode == 0:
            logger.info(f"K8s job submitted: {job_name}")
            return job_name
        else:
            raise RuntimeError(f"Failed to submit job: {stderr.decode()}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="ML Training Pipeline")
    subparsers = parser.add_subparsers(dest="cmd", required=True)

    run = subparsers.add_parser("run", help="Run training")
    run.add_argument("--model-name", required=True)
    run.add_argument("--dataset", required=True)
    run.add_argument("--validation")
    run.add_argument("--trigger", default="scheduled",
                     choices=["scheduled", "data_drift", "new_data", "performance_drop"])

    detect = subparsers.add_parser("detect-drift", help="Detect data drift")
    detect.add_argument("reference")
    detect.add_argument("current")

    args = parser.parse_args()

    if args.cmd == "run":
        from registry import get_registry
        config = TrainingConfig(
            model_name=args.model_name,
            dataset_path=args.dataset,
            validation_path=args.validation,
            trigger_type=TriggerType(args.trigger),
        )
        pipeline = TrainingPipeline(lambda h: None, get_registry())
        result = asyncio.run(pipeline.run_training(config))
        print(json.dumps(result.__dict__, indent=2, default=str))

    elif args.cmd == "detect-drift":
        import pandas as pd
        ref = pd.read_csv(args.reference).values
        cur = pd.read_csv(args.current).values
        detector = DataDriftDetector()
        result = detector.detect_drift(ref, cur)
        print(json.dumps(result.__dict__, indent=2))