#!/usr/bin/env python3
"""
Wasteland Director - LLM Integration Framework
===============================================

Dual-purpose engine for automated script enhancement and advanced prompt engineering.

Architecture:
- Prompt Wizardry: Recursive intent decomposition, multi-shot/chain-of-thought optimization
- Script Refinement: Code/dialogue analysis, structural integrity, stylistic consistency
- Agentic Workflow: Self-evaluation, semantic search, iterative feedback loops
- Quality Benchmarks: Built-in evaluation criteria for continuous improvement

Usage:
    from src.lib.python.llm_framework import ScriptRefinementEngine, PromptWizardry

    engine = ScriptRefinementEngine()
    result = await engine.refine_script(script_content, context)
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Awaitable, Callable, Optional

import numpy as np

logger = logging.getLogger("llm-framework")

# ---------------------------------------------------------------------------
# Quality Benchmarks
# ---------------------------------------------------------------------------


class QualityDimension(Enum):
    STRUCTURAL_INTEGRITY = "structural_integrity"
    STYLISTIC_CONSISTENCY = "stylistic_consistency"
    LOGICAL_FLOW = "logical_flow"
    CLARITY = "clarity"
    CREATIVITY = "creativity"
    TECHNICAL_ACCURACY = "technical_accuracy"


@dataclass
class QualityScore:
    dimension: QualityDimension
    score: float  # 0.0 - 1.0
    confidence: float  # 0.0 - 1.0
    feedback: str
    suggestions: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "dimension": self.dimension.value,
            "score": self.score,
            "confidence": self.confidence,
            "feedback": self.feedback,
            "suggestions": self.suggestions,
        }


@dataclass
class EvaluationResult:
    overall_score: float
    scores: list[QualityScore]
    summary: str
    iteration: int

    def to_dict(self) -> dict[str, Any]:
        return {
            "overall_score": self.overall_score,
            "scores": [s.to_dict() for s in self.scores],
            "summary": self.summary,
            "iteration": self.iteration,
        }

# ---------------------------------------------------------------------------
# Prompt Types
# ---------------------------------------------------------------------------


class PromptStrategy(Enum):
    CHAIN_OF_THOUGHT = "chain_of_thought"
    MULTI_SHOT = "multi_shot"
    FEW_SHOT = "few_shot"
    ZERO_SHOT = "zero_shot"
    TREE_OF_THOUGHT = "tree_of_thought"
    REFLECTION = "reflection"


@dataclass
class PromptTemplate:
    name: str
    strategy: PromptStrategy
    system_prompt: str
    user_prompt_template: str
    examples: list[dict[str, str]] = field(default_factory=list)
    temperature: float = 0.7
    max_tokens: int = 4096

    def format(self, **kwargs) -> str:
        return self.user_prompt_template.format(**kwargs)


@dataclass
class DecomposedIntent:
    original_intent: str
    sub_intents: list[str]
    dependencies: dict[str, list[str]]  # sub_intent -> list of dependencies
    suggested_strategy: PromptStrategy
    estimated_complexity: float  # 0.0 - 1.0
    required_context: list[str]

# ---------------------------------------------------------------------------
# Semantic Search
# ---------------------------------------------------------------------------


class SemanticSearch:
    """Lightweight semantic search using embeddings."""

    def __init__(self):
        self._embeddings: dict[str, np.ndarray] = {}
        self._chunks: dict[str, str] = {}

    def add_chunk(self, chunk_id: str, text: str, embedding: Optional[np.ndarray] = None):
        """Add a text chunk with optional pre-computed embedding."""
        self._chunks[chunk_id] = text
        if embedding is not None:
            self._embeddings[chunk_id] = embedding

    def search(self, query_embedding: np.ndarray, k: int = 5) -> list[tuple[str, float]]:
        """Find top-k similar chunks."""
        if not self._embeddings:
            return []

        similarities = []
        for chunk_id, emb in self._embeddings.items():
            similarity = float(np.dot(query_embedding, emb) / (np.linalg.norm(query_embedding) * np.linalg.norm(emb)))
            similarities.append((chunk_id, similarity))

        similarities.sort(key=lambda x: x[1], reverse=True)
        return similarities[:k]

# ---------------------------------------------------------------------------
# Abstract LLM Interface
# ---------------------------------------------------------------------------


class LLMInterface(ABC):
    """Abstract interface for LLM providers."""

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        **kwargs,
    ) -> str:
        """Generate text from the LLM."""
        pass

    @abstractmethod
    async def embed(self, text: str) -> np.ndarray:
        """Generate embeddings for text."""
        pass

# ---------------------------------------------------------------------------
# Prompt Wizardry Module
# ---------------------------------------------------------------------------


class PromptWizardry:
    """
    Recursive intent decomposition and prompt optimization engine.

    Features:
    - Recursive intent decomposition
    - Multi-strategy prompt generation (CoT, few-shot, tree-of-thought)
    - Prompt chain optimization
    - Self-evaluating prompt effectiveness
    """

    SYSTEM_PROMPT_DECOMPOSE = """
    You are an expert prompt engineer. Decompose complex user intents into
    optimized, structured sub-intents that can be addressed sequentially or
    in parallel. Identify dependencies and suggest the best prompting strategy.
    """

    SYSTEM_PROMPT_OPTIMIZE = """
    You are an expert prompt optimizer. Refine prompts for maximum clarity,
    effectiveness, and alignment with the intended task. Consider the
    target model's capabilities and the desired output format.
    """

    def __init__(self, llm: LLMInterface):
        self.llm = llm
        self._semantic_search = SemanticSearch()
        self._prompt_templates: dict[str, PromptTemplate] = {}
        self._init_templates()

    def _init_templates(self):
        """Initialize default prompt templates."""
        self._prompt_templates = {
            "chain_of_thought": PromptTemplate(
                name="chain_of_thought",
                strategy=PromptStrategy.CHAIN_OF_THOUGHT,
                system_prompt="You are a helpful assistant that thinks step by step.",
                user_prompt_template="Question: {query}\n\nLet me work through this carefully:\n\n",
            ),
            "multi_shot": PromptTemplate(
                name="multi_shot",
                strategy=PromptStrategy.MULTI_SHOT,
                system_prompt="You are a helpful assistant.",
                user_prompt_template="Examples:\n{examples}\n\nNow complete:\n{query}\n",
            ),
        }

    async def decompose_intent(self, intent: str, context: Optional[dict] = None) -> DecomposedIntent:
        """
        Recursively decompose a complex intent into manageable sub-intents.
        """
        prompt = f"""
        Intent: "{intent}"
        Context: {json.dumps(context or {}, indent=2)}

        Decompose this intent into:
        1. Sub-intents (atomic, actionable)
        2. Dependencies between sub-intents
        3. Recommended strategy (chain_of_thought, multi_shot, etc.)
        4. Required context snippets

        Output format:
        SUB-INTENTS:
        - [id]: description

        DEPENDENCIES:
        - [id] -> [dependent_ids]

        STRATEGY: [strategy_name]
        COMPLEXITY: [0.0-1.0]
        CONTEXT_NEEDED: [list of context topics]
        """

        response = await self.llm.generate(
            prompt,
            system_prompt=self.SYSTEM_PROMPT_DECOMPOSE,
            temperature=0.3,
        )

        return self._parse_decomposition(response, intent)

    def _parse_decomposition(self, response: str, original_intent: str) -> DecomposedIntent:
        """Parse LLM response into DecomposedIntent structure."""
        lines = response.strip().split("\n")

        sub_intents = []
        current_section = None
        strategy = PromptStrategy.CHAIN_OF_THOUGHT

        for line in lines:
            line = line.strip()
            if line.startswith("SUB-INTENTS:"):
                current_section = "sub_intents"
            elif line.startswith("DEPENDENCIES:"):
                current_section = "dependencies"
            elif line.startswith("STRATEGY:"):
                strategy_str = line.split(":", 1)[1].strip()
                strategy = PromptStrategy(strategy_str) if strategy_str in [s.value for s in PromptStrategy] else PromptStrategy.CHAIN_OF_THOUGHT
            elif line.startswith("- ") and current_section == "sub_intents":
                sub_intents.append(line[2:].strip())

        return DecomposedIntent(
            original_intent=original_intent,
            sub_intents=sub_intents if sub_intents else [original_intent],
            dependencies={},
            suggested_strategy=strategy,
            estimated_complexity=0.5,
            required_context=[],
        )

    async def optimize_prompt(
        self,
        prompt: str,
        strategy: PromptStrategy = PromptStrategy.CHAIN_OF_THOUGHT,
        context: Optional[list[str]] = None,
    ) -> str:
        """Optimize a prompt for the given strategy."""
        optimization_request = f"""
        Original prompt: "{prompt}"
        Strategy: {strategy.value}
        Context: {context or "none"}

        Optimize this prompt for:
        1. Clarity and specificity
        2. Structure appropriate for {strategy.value}
        3. Inclusion of relevant context
        4. Clear output format specification
        """

        return await self.llm.generate(
            optimization_request,
            system_prompt=self.SYSTEM_PROMPT_OPTIMIZE,
            temperature=0.5,
        )

    async def generate_prompt_chain(
        self,
        decomposed: DecomposedIntent,
    ) -> list[PromptTemplate]:
        """Generate a chain of optimized prompts for the decomposed intent."""
        chain = []

        for i, sub_intent in enumerate(decomposed.sub_intents):
            base_template = self._prompt_templates.get(
                decomposed.suggested_strategy.value,
                PromptTemplate(
                    name=f"step_{i}",
                    strategy=decomposed.suggested_strategy,
                    system_prompt="You are a helpful assistant.",
                    user_prompt_template=sub_intent,
                ),
            )

            optimized = await self.optimize_prompt(
                sub_intent,
                decomposed.suggested_strategy,
            )

            chain.append(PromptTemplate(
                name=f"step_{i}",
                strategy=decomposed.suggested_strategy,
                system_prompt=base_template.system_prompt,
                user_prompt_template=optimized,
            ))

        return chain

# ---------------------------------------------------------------------------
# Script Refinement Pipeline
# ---------------------------------------------------------------------------


class ScriptRefinementEngine:
    """
    Analyzes and refines scripts/dialogue/code for quality and consistency.

    Features:
    - Structural integrity analysis
    - Stylistic consistency checking
    - Logical flow validation
    - Iterative refinement with feedback loops
    """

    EVALUATION_PROMPT = """
    Evaluate the following script/content on these dimensions:
    1. Structural Integrity (organization, coherence)
    2. Stylistic Consistency (voice, tone, formatting)
    3. Logical Flow (transitions, causality)
    4. Clarity (readability, comprehension)
    5. Creativity (originality, engagement)

    Content:
    {content}

    For each dimension, provide:
    - Score (0.0-1.0)
    - Brief feedback
    - 2-3 specific suggestions

    Output JSON format:
    {{"scores": [{{"dimension": "...", "score": ..., "feedback": "...", "suggestions": [...]}}], "overall": ...}}
    """

    def __init__(self, llm: LLMInterface):
        self.llm = llm
        self._semantic_search = SemanticSearch()

    async def refine_script(
        self,
        content: str,
        context: Optional[dict] = None,
        max_iterations: int = 3,
    ) -> tuple[str, EvaluationResult]:
        """
        Iteratively refine a script based on quality evaluation.
        """
        current_content = content
        iteration = 0
        best_result = None

        while iteration < max_iterations:
            evaluation = await self._evaluate_script(current_content)

            if best_result is None or evaluation.overall_score > best_result.overall_score:
                best_result = evaluation

            if evaluation.overall_score >= 0.9:
                break

            current_content = await self._apply_refinements(
                current_content,
                evaluation,
                context,
            )

            iteration += 1

        return current_content, best_result or EvaluationResult(
            overall_score=0.0,
            scores=[],
            summary="No evaluation performed",
            iteration=0,
        )

    async def _evaluate_script(self, content: str) -> EvaluationResult:
        """Evaluate script quality across multiple dimensions."""
        prompt = self.EVALUATION_PROMPT.format(content=content[:10000])

        try:
            response = await self.llm.generate(prompt, temperature=0.3)
            data = json.loads(response)

            scores = [
                QualityScore(
                    dimension=QualityDimension(s["dimension"]),
                    score=s["score"],
                    confidence=0.8,
                    feedback=s["feedback"],
                    suggestions=s.get("suggestions", []),
                )
                for s in data["scores"]
            ]

            return EvaluationResult(
                overall_score=data.get("overall", sum(s.score for s in scores) / len(scores)),
                scores=scores,
                summary=data.get("summary", ""),
                iteration=0,
            )
        except (json.JSONDecodeError, KeyError) as e:
            logger.warning(f"Evaluation parsing failed: {e}")
            return EvaluationResult(
                overall_score=0.5,
                scores=[],
                summary="Evaluation failed",
                iteration=0,
            )

    async def _apply_refinements(
        self,
        content: str,
        evaluation: EvaluationResult,
        context: Optional[dict],
    ) -> str:
        """Apply suggested refinements to the content."""
        low_score_dims = [s for s in evaluation.scores if s.score < 0.7]

        if not low_score_dims:
            return content

        refinement_prompt = f"""
        Original content:
        {content[:8000]}

        Issues to address:
        {json.dumps([{s.dimension.value: {"feedback": s.feedback, "suggestions": s.suggestions}} for s in low_score_dims], indent=2)}

        Provide a refined version that addresses these issues while maintaining the core content.
        Focus on: {", ".join(s.dimension.value for s in low_score_dims)}
        """

        return await self.llm.generate(refinement_prompt, temperature=0.7)

# ---------------------------------------------------------------------------
# Integrated Framework
# ---------------------------------------------------------------------------


class LLMIntegrationFramework:
    """
    Integrated framework combining Prompt Wizardry and Script Refinement.

    Provides agentic workflows with self-evaluation and feedback loops.
    """

    def __init__(self, llm: LLMInterface):
        self.llm = llm
        self.prompt_wizardry = PromptWizardry(llm)
        self.script_engine = ScriptRefinementEngine(llm)
        self._feedback_history: list[EvaluationResult] = []

    async def process_request(
        self,
        user_input: str,
        content: Optional[str] = None,
        context: Optional[dict] = None,
    ) -> dict[str, Any]:
        """
        Process a user request through the integrated framework.
        """
        # Step 1: Decompose intent
        decomposed = await self.prompt_wizardry.decompose_intent(user_input, context)

        # Step 2: Generate prompt chain
        prompt_chain = await self.prompt_wizardry.generate_prompt_chain(decomposed)

        # Step 3: Execute prompts
        results = []
        for i, template in enumerate(prompt_chain):
            output = await self.llm.generate(
                template.format(**context or {}),
                system_prompt=template.system_prompt,
                temperature=template.temperature,
            )
            results.append(output)

        # Step 4: Refine script if content provided
        final_content = content
        evaluation = None
        if content:
            final_content, evaluation = await self.script_engine.refine_script(content, context)
            if evaluation:
                self._feedback_history.append(evaluation)

        return {
            "intent": decomposed.original_intent,
            "sub_intents": decomposed.sub_intents,
            "strategy": decomposed.suggested_strategy.value,
            "prompt_chain": len(prompt_chain),
            "generated_results": results,
            "refined_content": final_content,
            "evaluation": evaluation.to_dict() if evaluation else None,
        }

    def get_feedback_summary(self) -> dict[str, Any]:
        """Get summary of feedback history for iterative improvement."""
        if not self._feedback_history:
            return {"iterations": 0}

        scores = [e.overall_score for e in self._feedback_history]
        return {
            "iterations": len(self._feedback_history),
            "avg_score": sum(scores) / len(scores),
            "best_score": max(scores),
            "improvement": scores[-1] - scores[0] if len(scores) > 1 else 0,
        }

# ---------------------------------------------------------------------------
# Mock LLM for Testing
# ---------------------------------------------------------------------------


class MockLLM(LLMInterface):
    """Mock LLM for testing without API calls."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        **kwargs,
    ) -> str:
        await asyncio.sleep(0.1)
        return f"Generated response for: {prompt[:50]}..."

    async def embed(self, text: str) -> np.ndarray:
        await asyncio.sleep(0.05)
        return np.random.randn(768)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


async def main():
    """CLI entry point."""
    import argparse

    parser = argparse.ArgumentParser(description="LLM Integration Framework")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Decompose command
    decompose_parser = subparsers.add_parser("decompose", help="Decompose an intent")
    decompose_parser.add_argument("intent")

    # Refine command
    refine_parser = subparsers.add_parser("refine", help="Refine a script")
    refine_parser.add_argument("file", type=Path)

    # Process command
    process_parser = subparsers.add_parser("process", help="Process integrated request")
    process_parser.add_argument("request")
    process_parser.add_argument("--content", type=Path)

    args = parser.parse_args()

    llm = MockLLM()
    framework = LLMIntegrationFramework(llm)

    if args.command == "decompose":
        result = await framework.prompt_wizardry.decompose_intent(args.intent)
        print(json.dumps({
            "original": result.original_intent,
            "sub_intents": result.sub_intents,
            "strategy": result.suggested_strategy.value,
        }, indent=2))

    elif args.command == "refine":
        content = args.file.read_text()
        refined, evaluation = await framework.script_engine.refine_script(content)
        print(json.dumps({
            "original_length": len(content),
            "refined_length": len(refined),
            "evaluation": evaluation.to_dict(),
        }, indent=2))

    elif args.command == "process":
        content = args.content.read_text() if args.content else None
        result = await framework.process_request(args.request, content)
        print(json.dumps(result, indent=2, default=str))


if __name__ == "__main__":
    asyncio.run(main())