# LLM Integration Framework

Sophisticated dual-purpose engine for automated script enhancement and advanced prompt engineering.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    LLMIntegrationFramework                   │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐                 │
│  │ PromptWizardry  │    │ ScriptEngine    │                 │
│  │                 │    │                 │                 │
│  │ • Intent        │    │ • Quality       │                 │
│  │   Decomposition │    │   Evaluation    │                 │
│  │ • Multi-shot    │    │ • Refinement    │                 │
│  │ • Chain-of-     │    │ • Feedback      │                 │
│  │   Thought       │    │   Loops         │                 │
│  └────────┬────────┘    └────────┬────────┘                 │
│           │                      │                            │
│           ▼                      ▼                            │
│  ┌──────────────────────────────────────────┐              │
│  │         LLMInterface (Abstract)          │              │
│  │  - generate()                              │              │
│  │  - embed()                                 │              │
│  └──────────────────────────────────────────┘              │
└─────────────────────────────────────────────────────────────┘
```

## Components

### 1. Prompt Wizardry

Recursive intent decomposition with multi-strategy prompt optimization:

- **Intent Decomposition**: Breaks complex requests into atomic sub-intents
- **Strategy Selection**: Chooses optimal approach (CoT, multi-shot, few-shot, tree-of-thought)
- **Prompt Chain Generation**: Creates sequential prompts for complex workflows
- **Self-Optimization**: Refines prompts based on effectiveness metrics

### 2. Script Refinement Engine

Quality-focused script analysis and enhancement:

- **Structural Integrity**: Organization, coherence, flow analysis
- **Stylistic Consistency**: Voice, tone, formatting checks
- **Logical Flow**: Transitions and causality validation
- **Iterative Refinement**: Multi-pass improvement with feedback

### 3. Quality Benchmarks

Six-dimensional evaluation system:

| Dimension | Description |
|-----------|-------------|
| Structural Integrity | Organization and coherence |
| Stylistic Consistency | Voice, tone, formatting alignment |
| Logical Flow | Transitions and causality |
| Clarity | Readability and comprehension |
| Creativity | Originality and engagement |
| Technical Accuracy | Correctness of technical content |

## Usage

### Basic Integration

```python
from src.lib.python.llm_framework import (
    LLMIntegrationFramework,
    LLMInterface,
    PromptStrategy,
)

class MyLLM(LLMInterface):
    async def generate(self, prompt, system_prompt=None, **kwargs):
        # Your LLM implementation
        pass

    async def embed(self, text):
        # Return embedding vector
        pass

framework = LLMIntegrationFramework(MyLLM())
```

### Prompt Wizardry

```python
from src.lib.python.llm_framework import PromptWizardry

wizardry = PromptWizardry(llm)

# Decompose complex intent
intent = await wizardry.decompose_intent(
    "Write a post-apocalyptic story with complex character arcs",
    {"genre": "sci-fi", "length": "novel"}
)

# Generate optimized prompt chain
chain = await wizardry.generate_prompt_chain(intent)
```

### Script Refinement

```python
from src.lib.python.llm_framework import ScriptRefinementEngine

engine = ScriptRefinementEngine(llm)

script = Path("story.txt").read_text()
refined, evaluation = await engine.refine_script(script)

print(f"Score improved from {evaluation.scores[0].score} to {evaluation.overall_score}")
```

### Integrated Processing

```python
from src.lib.python.llm_framework import LLMIntegrationFramework

framework = LLMIntegrationFramework(llm)

result = await framework.process_request(
    request="Create a screenplay for a wasteland adventure",
    content=existing_script,
    context={"genre": "post-apocalyptic", "style": "cinematic"}
)

print(result["refined_content"])
print(result["evaluation"])
```

### Feedback Loop Analysis

```python
summary = framework.get_feedback_summary()
print(f"Average quality improvement: {summary['avg_score']}")
```

## Prompt Strategies

| Strategy | Use Case |
|----------|----------|
| ZERO_SHOT | Simple, direct queries |
| FEW_SHOT | Examples needed for pattern matching |
| MULTI_SHOT | Complex pattern recognition with multiple examples |
| CHAIN_OF_THOUGHT | Logical reasoning, step-by-step problems |
| TREE_OF_THOUGHT | Exploration of multiple reasoning paths |
| REFLECTION | Self-critique and iterative improvement |

## CLI Usage

```bash
# Decompose an intent
python -m src.lib.python.llm_framework decompose "Write a complex story"

# Refine a script
python -m src.lib.python.llm_framework refine story.txt

# Process integrated request
python -m src.lib.python.llm_framework process "Improve this script" --content script.txt
```

## Implementation Notes

- Implements `LLMInterface` for any LLM provider (OpenAI, Anthropic, local models)
- `MockLLM` class provided for testing without API calls
- Semantic search enables context-aware refinement for long scripts
- Quality evaluation uses structured JSON output for reliable parsing