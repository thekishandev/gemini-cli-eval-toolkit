# Gemini CLI Eval Toolkit (Working Prototype)

This repository is a **Working Prototype** demonstrating the **Coverage Intelligence Engine** proposed for the [GSoC 2026: Behavioral Evaluations, Quality, and the OSS Community](https://github.com/google-gemini/gemini-cli/issues/23331) track.

The tool provides an unbiased, deterministic analysis of the [Gemini CLI](https://github.com/google-gemini/gemini-cli) test suite's behavioral coverage by leveraging native Abstract Syntax Tree (AST) parsing.

## 🏗 System Architecture & Technical Approach

The evaluation framework within the Gemini CLI (`packages/evals/`) is robust but lacks visibility into exactly *which* agent behaviors are covered and *how well* they are asserted. 

This toolkit introduces a **zero-runtime-coupling** architecture that reads TypeScript files and builds an inventory without importing or modifying the core agent runtime.

1. **AST Extraction Pipeline**: Uses the native TypeScript Compiler API (`ts.createSourceFile`, `ts.forEachChild`) to traverse `*.eval.ts` files.
2. **Metadata Harvesting**: Identifies `CallExpression` nodes matching `describe()` blocks to infer testing categories, and extracts arguments from `evalTest(policy, config)` invocations.
3. **Policy Mapping**: Detects `EvalPolicy` configuration flags (`ALWAYS_PASSES` vs. `USUALLY_PASSES`) and the declarative definitions defined in `TestRig` blocks.
4. **Heuristic Taxonomy Matching**: Diffs the extracted AST nodes against a static behavioral taxonomy matrix (e.g., Memory Persistence, Sandbox Recovery, Destructive-Operation Safety).
5. **Coverage Reporting**: Generates a standard output gap report calculating the total assertions per category and normalizing the percentage of deterministically passing tests.

## 🚀 Quickstart

This tool is designed to be cloned adjacently to the `gemini-cli` root directory.

### Prerequisites
- Node.js >= 18
- `gemini-cli` repository cloned in the parent directory

```bash
# 1. Directory Structure
# ├── gemini-cli/
# └── gemini-cli-eval-toolkit/

# 2. Install Dependencies
npm install

# 3. Execute the Coverage Engine
npm run eval:coverage
```

### Gap Report Output

The CLI pipeline yields a Markdown table directly into stdout detailing the exact state of the `gemini-cli` behavioral eval footprint:

```markdown
# Gemini CLI - AST Eval Coverage Report

Total files parsed: 23
Total evals extracted: 56

| Behavioral Category | Evals Count | % ALWAYS_PASSES | Status |
|:---|:---:|:---:|:---|
| Memory | 16 | 50% | 🟢 Solid |
| Model Steering | 10 | 20% | 🟢 Solid |
| Validation Fidelity | 4 | 0% | 🟡 Emerging |
| Delegation | 1 | 0% | 🟡 Emerging |
| Tool Routing | 6 | 33% | 🟢 Solid |
| Concurrency | 1 | 0% | 🟡 Emerging |
| Safety Guardrails | 2 | 0% | 🟡 Emerging |

*Note: 16 parsed evals mapped to 'Other / Uncategorized' categories.*
```

## 🛠 Why the Native TypeScript Compiler API?

We deliberately selected the native TypeScript Compiler API (`typescript`) over heavy wrapper libraries like `ts-morph` or `babel`. 

- **Zero Bloat**: Maintains a minimal dependency footprint, aligning perfectly with the Gemini CLI's monorepo standards.
- **Resilience to Regex Fragility**: Traditional file parsing via RegEx breaks when formatting, imports, or variable indirection changes. AST resolution guarantees accurate node extraction regardless of stylistic variations in the codebase.
- **Stateless Integration**: The parser merely acts as an observer, providing maximum safety—the tool cannot inadvertently introduce regressions or break existing `TestRig` logic.

## 📈 Future GSoC Integration: The "Behavioral Quality Flywheel"

This MVP represents Phase 1 (Module 1) of a systemic three-part proposal:

1. **Module 1 (This Repo)**: Eval Coverage Intelligence (The "Radar")
2. **Module 2**: Eval Development Kit / YAML-to-TypeScript Code-gen (The "Authoring Engine")
3. **Module 3**: Chat-Log-to-Eval Pipeline (The "Scenario Seeder")

When integrated into the monorepo's `packages/eval-tools/`, this engine will act as a CI gate, checking newly merged Pull Requests for un-tested tool footprints and automating quality visibility.
