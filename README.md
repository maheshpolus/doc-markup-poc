# Document Markup PoC

AI-powered compliance review that annotates `.docx` files with comments, tracked changes, and insertions — exactly as if a human reviewer used Track Changes in Microsoft Word.

## Quick Start

```bash
cd doc-markup-poc
npm install

# Generate the sample input document
node scripts/generate-sample.js

# Mode 2 — Test markup engine with pre-built findings (no API key needed)
node src/index.js --input sample/input.docx --findings sample/findings.json --output output/annotated.docx

# Mode 1 — Full AI pipeline (requires ANTHROPIC_API_KEY in .env)
node src/index.js --input sample/input.docx --rules rules/vendor-agreement.json --output output/annotated.docx

# With debug exports
node src/index.js \
  --input sample/input.docx \
  --rules rules/vendor-agreement.json \
  --output output/annotated.docx \
  --export-map output/structure-map.json \
  --export-findings output/generated-findings.json
```

## Environment Setup

Copy `.env` and fill in your key:
```bash
ANTHROPIC_API_KEY=sk-ant-...
```

## Output in Word

Open `output/annotated.docx` in Microsoft Word with the **Review** tab open:

| Finding type | What you see |
|---|---|
| COMMENT | Yellow highlight + sidebar comment with rule citation |
| REDLINE | Strikethrough old text + colored new text (tracked change) |
| INSERT | New paragraph in colored text, marked as insertion |

All changes attributed to **Fibi Compliance Engine**. Accept/Reject each individually.

## Project Structure

```
src/
  index.js              CLI entry point
  docx-parser.js        Unzip + load XML from .docx
  structure-mapper.js   Build paragraph structure map
  ai-evaluator.js       Claude API evaluation
  xml-utils.js          Shared XML helpers
  orchestrator.js       Apply all findings
  docx-writer.js        Repack to .docx
  engines/
    comment-engine.js   Add sidebar comments
    redline-engine.js   Tracked delete + insert
    insertion-engine.js Insert new paragraphs

rules/
  vendor-agreement.json  Sample rules for vendor contracts
  grant-proposal.json    Sample rules for grant proposals

sample/
  input.docx             Generated sample document
  findings.json          Pre-built findings for Mode 2 testing
```

## Writing Custom Rules

Copy `rules/vendor-agreement.json` and edit the `rules` array. Each rule needs:

| Field | Values | Purpose |
|---|---|---|
| `ruleId` | e.g. `"MY-001"` | Unique ID shown in comments |
| `action` | `COMMENT`, `REDLINE`, `INSERT` | What markup to apply |
| `checkType` | `VALUE_CHECK`, `MISSING_CONTENT`, `OBSERVATION` | How AI evaluates |
| `details` | Natural language | Instructions for the AI |
| `templateContent` | (optional) | Default text for INSERT rules |

Run with your custom rules file:
```bash
node src/index.js --input my-contract.docx --rules rules/my-rules.json --output output/reviewed.docx
```

## CLI Arguments

| Argument | Required | Description |
|---|---|---|
| `--input` | Yes | Path to input `.docx` |
| `--rules` | Mode 1 | Rules JSON → triggers AI evaluation |
| `--findings` | Mode 2 | Pre-built findings JSON → skip AI |
| `--output` | Yes | Output `.docx` path |
| `--export-map` | No | Save structure map JSON |
| `--export-findings` | No | Save AI findings JSON (Mode 1 only) |

If both `--rules` and `--findings` are provided, `--findings` wins (Mode 2).
