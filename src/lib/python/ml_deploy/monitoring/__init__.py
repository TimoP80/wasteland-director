#!/usr/bin/env python3
"""
Monitoring Layer - Real-time Model Decay Detection
===================================================

Features:
- Real-time performance monitoring
- Automated decay detection
- Retraining triggers
- Prometheus/Grafana integration
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from abc import ABC, abstractmethod
from collections import defaultdict, deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Optional, Protocol

import numpy as np

logger = logging.getLogger("ml-monitoring")

# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------


class DegradationType(Enum):
    ACCURACY_DROP = "accuracy_drop"
    LATENCY_SPIKE = "latency_spike"
    ERROR_RATE_INCREASE = "error_rate_increase"
    DATA_DRIFT = "data_drift"


# ---------------------------------------------------------------------------
# Data Classes
# ---------------------------------------------------------------------------


@dataclass
class MetricPoint:
    timestamp: float
    value: float
    labels: dict[str, str] = field(default_factory=dict)


@dataclass
class ModelMetrics:
    accuracy: Optional[float] = None
    latency_ms: Optional[float] = None
    error_rate: Optional[float] = None
    request_count: int = 0
    prediction_distribution: Optional[dict] = None


@dataclass
class Alert:
    alert_id: str
    degradation_type: DegradationType
    severity: str  # "warning", "critical"
    message: str
    threshold: float
    current_value: float
    triggered_at: str
    service_name: str
    model_version: str


# ---------------------------------------------------------------------------
# Metric Collector Interface
# ---------------------------------------------------------------------------


class MetricCollector(ABC):
    """Abstract metric collector."""

    @abstractmethod
    async def collect(self) -> ModelMetrics:
        pass


class PrometheusCollector(MetricCollector):
    """Collect metrics from Prometheus."""

    def __init__(self, prometheus_url: str = "http://localhost:9090"):
        self.url = prometheus_url

    async def collect(self) -> ModelMetrics:
        # In production, query Prometheus API
        return ModelMetrics(
            accuracy=0.95,
            latency_ms=50.0,
            error_rate=0.01,
            request_count=1000,
        )


# ---------------------------------------------------------------------------
# Monitoring System
# ---------------------------------------------------------------------------


class ModelMonitor:
    """
    Monitors model performance and triggers alerts/actions.
    """

    def __init__(
        self,
        service_name: str,
        model_version: str,
        accuracy_threshold: float = 0.90,
        latency_threshold: float = 100.0,
        error_rate_threshold: float = 0.05,
    ):
        self.service_name = service_name
        self.model_version = model_version
        self.accuracy_threshold = accuracy_threshold
        self.latency_threshold = latency_threshold
        self.error_rate_threshold = error_rate_threshold
        self.collector = PrometheusCollector()
        self._metrics_history: dict[str, deque] = defaultdict(lambda: deque(maxlen=100))
        self._alerts: list[Alert] = []
        self._monitoring = False
        self._callbacks: list[callable] = []

    def register_callback(self, callback: callable):
        """Register callback for triggered alerts."""
        self._callbacks.append(callback)

    async def start_monitoring(self, interval: int = 60):
        """Start monitoring loop."""
        self._monitoring = True
        logger.info(f"Starting monitoring for {self.service_name}:{self.model_version}")

        while self._monitoring:
            try:
                metrics = await self.collector.collect()
                await self._process_metrics(metrics)
                await asyncio.sleep(interval)
            except Exception as e:
                logger.error(f"Monitoring error: {e}")
                await asyncio.sleep(interval)

    async def _process_metrics(self, metrics: ModelMetrics):
        """Process collected metrics and trigger alerts if needed."""
        # Store metrics
        now = time.time()
        if metrics.accuracy is not None:
            self._metrics_history["accuracy"].append(MetricPoint(now, metrics.accuracy))
        if metrics.latency_ms is not None:
            self._metrics_history["latency"].append(MetricPoint(now, metrics.latency_ms))
        if metrics.error_rate is not None:
            self._metrics_history["error_rate"].append(MetricPoint(now, metrics.error_rate))

        # Check thresholds
        alerts = []

        if metrics.accuracy is not None and metrics.accuracy < self.accuracy_threshold:
            alert = Alert(
                alert_id=f"acc-{int(now)}",
                degradation_type=DegradationType.ACCURACY_DROP,
                severity="critical" if metrics.accuracy < self.accuracy_threshold * 0.8 else "warning",
                message=f"Accuracy dropped to {metrics.accuracy:.3f}",
                threshold=self.accuracy_threshold,
                current_value=metrics.accuracy,
                triggered_at=datetime.now(timezone.utc).isoformat(),
                service_name=self.service_name,
                model_version=self.model_version,
            )
            alerts.append(alert)

        if metrics.latency_ms is not None and metrics.latency_ms > self.latency_threshold:
            alert = Alert(
                alert_id=f"lat-{int(now)}",
                degradation_type=DegradationType.LATENCY_SPIKE,
                severity="critical",
                message=f"Latency spike to {metrics.latency_ms:.1f}ms",
                threshold=self.latency_threshold,
                current_value=metrics.latency_ms,
                triggered_at=datetime.now(timezone.utc).isoformat(),
                service_name=self.service_name,
                model_version=self.model_version,
            )
            alerts.append(alert)

        for alert in alerts:
            self._alerts.append(alert)
            await self._trigger_actions(alert)

    async def _trigger_actions(self, alert: Alert):
        """Trigger actions based on alert."""
        logger.warning(f"Alert triggered: {alert.message}")

        for callback in self._callbacks:
            try:
                await callback(alert)
            except Exception as e:
                logger.error(f"Callback error: {e}")

    def check_drift(self, reference_data: np.ndarray, current_data: np.ndarray) -> Alert:
        """Check for data drift and return alert if significant."""
        from scipy import stats

        drift_detected = False
        p_value = 1.0

        for i in range(min(reference_data.shape[1], current_data.shape[1])):
            _, p = stats.ks_2samp(reference_data[:, i], current_data[:, i])
            if p < 0.05:
                drift_detected = True
                p_value = min(p_value, p)

        if drift_detected:
            return Alert(
                alert_id=f"drift-{int(time.time())}",
                degradation_type=DegradationType.DATA_DRIFT,
                severity="warning",
                message=f"Data drift detected (p={p_value:.4f})",
                threshold=0.05,
                current_value=p_value,
                triggered_at=datetime.now(timezone.utc).isoformat(),
                service_name=self.service_name,
                model_version=self.model_version,
            )
        return None

    def stop_monitoring(self):
        """Stop monitoring loop."""
        self._monitoring = False


# ---------------------------------------------------------------------------
# Retraining Trigger
# ---------------------------------------------------------------------------


class AutomatedRetrainingTrigger:
    """
    Automatically triggers retraining based on monitoring alerts.
    """

    def __init__(self, registry, training_pipeline):
        self.registry = registry
        self.training_pipeline = training_pipeline
        self._alert_counts: dict[str, int] = defaultdict(int)

    async def handle_alert(self, alert: Alert):
        """Handle alert and potentially trigger retraining."""
        alert_key = f"{alert.service_name}:{alert.degradation_type.value}"
        self._alert_counts[alert_key] += 1

        # Trigger retraining after threshold alerts
        if self._alert_counts[alert_key] >= 3:
            await self._trigger_retraining(alert)
            self._alert_counts[alert_key] = 0

    async def _trigger_retraining(self, alert: Alert):
        """Trigger model retraining."""
        from training import TrainingConfig, TriggerType

        config = TrainingConfig(
            model_name=alert.service_name,
            dataset_path="/data/latest.csv",
            trigger_type=TriggerType.PERFORMANCE_DROP,
            run_id=f"retrain-{int(time.time())}",
        )

        logger.info(f"Triggering retraining for {alert.service_name} due to {alert.degradation_type.value}")

        # In production, would submit to training pipeline
        result = await self.training_pipeline.run_training(config)
        logger.info(f"Retraining completed: {result.version}")


# ---------------------------------------------------------------------------
# Prometheus Exporter
# ---------------------------------------------------------------------------


class PrometheusExporter:
    """Export metrics to Prometheus format."""

    def __init__(self):
        self._metrics: dict[str, MetricPoint] = {}

    def observe(self, name: str, value: float, labels: Optional[dict] = None):
        """Record an observation."""
        self._metrics[name] = MetricPoint(
            timestamp=time.time(),
            value=value,
            labels=labels or {},
        )

    def to_prometheus_format(self) -> str:
        """Export in Prometheus text format."""
        lines = []
        for name, point in self._metrics.items():
            label_str = ",".join(f'{k}="{v}"' for k, v in point.labels.items())
            lines.append(f'{name}{{{label_str}}} {point.value}')
        return "\n".join(lines)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Model Monitoring")
    subparsers = parser.add_subparsers(dest="cmd", required=True)

    monitor = subparsers.add_parser("monitor", help="Start monitoring")
    monitor.add_argument("--service", required=True)
    monitor.add_argument("--version", required=True)
    monitor.add_argument("--interval", type=int, default=60)

    check = subparsers.add_parser("check-drift", help="Check data drift")
    check.add_argument("reference")
    check.add_argument("current")

    args = parser.parse_args()

    if args.cmd == "monitor":
        monitor = ModelMonitor(args.service, args.version)
        asyncio.run(monitor.start_monitoring(args.interval))

    elif args.cmd == "check-drift":
        import pandas as pd
        ref = pd.read_csv(args.reference).values
        cur = pd.read_csv(args.current).values
        monitor = ModelMonitor("test", "v1")
        alert = monitor.check_drift(ref, cur)
        print(json.dumps(alert.__dict__ if alert else {"drift": False}, indent=2))