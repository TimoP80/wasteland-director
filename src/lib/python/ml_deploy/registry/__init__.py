#!/usr/bin/env python3
"""
Model Registry - Version Control for ML Models
==============================================

Implements a centralized model registry with:
- Semantic versioning for models
- Metadata tracking (metrics, parameters, artifacts)
- Stage management (staging, production, archived)
- Integration with artifact stores (S3, GCS, local)
"""

from __future__ import annotations

import hashlib
import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Optional, Union

logger = logging.getLogger("model-registry")

# ---------------------------------------------------------------------------
# Enums and Data Classes
# ---------------------------------------------------------------------------


class ModelStage(str, Enum):
    NONE = "none"
    STAGING = "staging"
    PRODUCTION = "production"
    ARCHIVED = "archived"


class ModelType(str, Enum):
    CLASSIFICATION = "classification"
    REGRESSION = "regression"
    CLUSTERING = "clustering"
    GENERATION = "generation"


@dataclass
class ModelVersion:
    name: str
    version: str
    stage: ModelStage = ModelStage.NONE
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: Optional[str] = None
    description: Optional[str] = None
    metrics: dict[str, float] = field(default_factory=dict)
    parameters: dict[str, Any] = field(default_factory=dict)
    tags: list[str] = field(default_factory=list)
    artifact_path: Optional[str] = None
    run_id: Optional[str] = None
    user: Optional[str] = None
    source_path: Optional[str] = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "version": self.version,
            "stage": self.stage.value,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "description": self.description,
            "metrics": self.metrics,
            "parameters": self.parameters,
            "tags": self.tags,
            "artifact_path": self.artifact_path,
            "run_id": self.run_id,
            "user": self.user,
            "source_path": self.source_path,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> ModelVersion:
        return cls(
            name=data["name"],
            version=data["version"],
            stage=ModelStage(data.get("stage", "none")),
            created_at=data.get("created_at", datetime.now(timezone.utc).isoformat()),
            updated_at=data.get("updated_at"),
            description=data.get("description"),
            metrics=data.get("metrics", {}),
            parameters=data.get("parameters", {}),
            tags=data.get("tags", []),
            artifact_path=data.get("artifact_path"),
            run_id=data.get("run_id"),
            user=data.get("user"),
            source_path=data.get("source_path"),
        )


# ---------------------------------------------------------------------------
# Artifact Store Interface
# ---------------------------------------------------------------------------


class ArtifactStore:
    """Abstract interface for artifact storage."""

    def upload(self, local_path: Union[str, Path], remote_path: str) -> str:
        raise NotImplementedError

    def download(self, remote_path: str, local_path: Union[str, Path]) -> str:
        raise NotImplementedError

    def exists(self, remote_path: str) -> bool:
        raise NotImplementedError


class LocalArtifactStore(ArtifactStore):
    """Local filesystem artifact store."""

    def __init__(self, base_path: str = "./artifacts"):
        self.base_path = Path(base_path)
        self.base_path.mkdir(parents=True, exist_ok=True)

    def upload(self, local_path: Union[str, Path], remote_path: str) -> str:
        local = Path(local_path)
        target = self.base_path / remote_path
        target.parent.mkdir(parents=True, exist_ok=True)
        import shutil
        shutil.copy2(local, target)
        return str(target)

    def download(self, remote_path: str, local_path: Union[str, Path]) -> str:
        source = self.base_path / remote_path
        target = Path(local_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        import shutil
        shutil.copy2(source, target)
        return str(target)

    def exists(self, remote_path: str) -> bool:
        return (self.base_path / remote_path).exists()


# ---------------------------------------------------------------------------
# Model Registry
# ---------------------------------------------------------------------------


class ModelRegistry:
    """
    Centralized model registry with version control.

    Usage:
        registry = ModelRegistry()
        version = registry.register_model(
            name="wasteland_classifier",
            artifact_path="/models/classifier_v1.pkl",
            metrics={"accuracy": 0.95, "f1": 0.92},
            parameters={"learning_rate": 0.001},
        )
    """

    def __init__(self, root_path: str = "./model_registry"):
        self.root_path = Path(root_path)
        self.registry_path = self.root_path / "registry.json"
        self.artifact_store = LocalArtifactStore(str(self.root_path / "artifacts"))
        self._models: dict[str, dict[str, ModelVersion]] = {}
        self._load()

    def _load(self):
        """Load registry from disk."""
        if self.registry_path.exists():
            with open(self.registry_path) as f:
                data = json.load(f)
                for name, versions in data.items():
                    self._models[name] = {
                        v["version"]: ModelVersion.from_dict(v)
                        for v in versions
                    }

    def _save(self):
        """Save registry to disk."""
        self.root_path.mkdir(parents=True, exist_ok=True)
        data = {
            name: [v.to_dict() for v in versions.values()]
            for name, versions in self._models.items()
        }
        with open(self.registry_path, "w") as f:
            json.dump(data, f, indent=2)

    def _generate_version(self, name: str) -> str:
        """Generate semantic version for a model."""
        if name not in self._models or not self._models[name]:
            return "1.0.0"

        versions = sorted(self._models[name].keys())
        latest = versions[-1]
        parts = latest.split(".")
        major, minor, patch = int(parts[0]), int(parts[1]), int(parts[2]) + 1
        return f"{major}.{minor}.{patch}"

    def register_model(
        self,
        name: str,
        artifact_path: Optional[str] = None,
        metrics: Optional[dict[str, float]] = None,
        parameters: Optional[dict[str, Any]] = None,
        description: Optional[str] = None,
        tags: Optional[list[str]] = None,
        run_id: Optional[str] = None,
        source_path: Optional[str] = None,
        user: Optional[str] = None,
        version: Optional[str] = None,
    ) -> ModelVersion:
        """Register a new model version."""
        if name not in self._models:
            self._models[name] = {}

        version = version or self._generate_version(name)
        model_version = ModelVersion(
            name=name,
            version=version,
            metrics=metrics or {},
            parameters=parameters or {},
            description=description,
            tags=tags or [],
            artifact_path=artifact_path,
            run_id=run_id,
            user=user or "system",
            source_path=source_path,
        )

        self._models[name][version] = model_version
        self._save()
        logger.info(f"Registered model {name}:{version}")
        return model_version

    def get_model(self, name: str, version: Optional[str] = None) -> Optional[ModelVersion]:
        """Get model version by name and optional version."""
        if name not in self._models:
            return None
        if version:
            return self._models[name].get(version)
        versions = sorted(self._models[name].keys())
        return self._models[name].get(versions[-1]) if versions else None

    def get_latest_production(self, name: str) -> Optional[ModelVersion]:
        """Get the latest production version of a model."""
        if name not in self._models:
            return None
        for version in sorted(self._models[name].keys(), reverse=True):
            if self._models[name][version].stage == ModelStage.PRODUCTION:
                return self._models[name][version]
        return None

    def transition_stage(self, name: str, version: str, stage: ModelStage) -> bool:
        """Transition a model version to a new stage."""
        if name not in self._models or version not in self._models[name]:
            return False

        model = self._models[name][version]
        old_stage = model.stage

        # If moving to production, archive existing production versions
        if stage == ModelStage.PRODUCTION:
            for v in self._models[name].values():
                if v.stage == ModelStage.PRODUCTION:
                    v.stage = ModelStage.ARCHIVED
                    v.updated_at = datetime.now(timezone.utc).isoformat()

        model.stage = stage
        model.updated_at = datetime.now(timezone.utc).isoformat()
        self._save()
        logger.info(f"Model {name}:{version} transitioned from {old_stage.value} to {stage.value}")
        return True

    def search_models(
        self,
        name_pattern: Optional[str] = None,
        stage: Optional[ModelStage] = None,
        tag: Optional[str] = None,
        min_metric: Optional[dict[str, float]] = None,
    ) -> list[ModelVersion]:
        """Search models by criteria."""
        results = []
        for model_name, versions in self._models.items():
            for model in versions.values():
                if name_pattern and name_pattern not in model_name:
                    continue
                if stage and model.stage != stage:
                    continue
                if tag and tag not in model.tags:
                    continue
                if min_metric:
                    for metric, threshold in min_metric.items():
                        if model.metrics.get(metric, 0) < threshold:
                            continue
                results.append(model)
        return results

    def delete_model(self, name: str, version: Optional[str] = None) -> bool:
        """Delete a model version or entire model."""
        if name not in self._models:
            return False
        if version:
            del self._models[name][version]
        else:
            del self._models[name]
        self._save()
        return True


# Singleton registry instance
_registry: Optional[ModelRegistry] = None


def get_registry() -> ModelRegistry:
    """Get singleton registry instance."""
    global _registry
    if _registry is None:
        _registry = ModelRegistry()
    return _registry


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Model Registry CLI")
    subparsers = parser.add_subparsers(dest="cmd", required=True)

    register = subparsers.add_parser("register", help="Register a model")
    register.add_argument("name")
    register.add_argument("--artifact", required=True)
    register.add_argument("--metric", action="append", default=[])

    get = subparsers.add_parser("get", help="Get model info")
    get.add_argument("name")
    get.add_argument("--version")
    get.add_argument("--stage")

    list_cmd = subparsers.add_parser("list", help="List models")
    list_cmd.add_argument("--stage")
    list_cmd.add_argument("--tag")

    transition = subparsers.add_parser("transition", help="Transition stage")
    transition.add_argument("name")
    transition.add_argument("version")
    transition.add_argument("stage", choices=["staging", "production", "archived"])

    args = parser.parse_args()
    registry = get_registry()

    if args.cmd == "register":
        metrics = {}
        for m in args.metric:
            key, val = m.split("=")
            metrics[key] = float(val)
        model = registry.register_model(args.name, args.artifact, metrics=metrics)
        print(f"Registered {model.name}:{model.version}")

    elif args.cmd == "get":
        model = registry.get_model(args.name, args.version)
        if model:
            print(json.dumps(model.to_dict(), indent=2))
        else:
            print("Model not found")

    elif args.cmd == "list":
        stage = ModelStage(args.stage) if args.stage else None
        models = registry.search_models(stage=stage, tag=args.tag)
        for m in models:
            print(f"{m.name}:{m.version} [{m.stage.value}]")

    elif args.cmd == "transition":
        success = registry.transition_stage(args.name, args.version, ModelStage(args.stage))
        print("Success" if success else "Failed")