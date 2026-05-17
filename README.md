# Agentic Code Eval Starter

Dependency-free starter for comparing AI coding-agent outputs against the evidence a maintainer or AI-evaluation platform actually needs: acceptance coverage, test results, scope control, review risk, and handoff quality.

Use it when a task asks for side-by-side model evaluation, code-review judgement, CI triage, or a clear recommendation between multiple candidate patches.

## Hire This Capability

Photon101 offers this as a bounded async review and handoff service:

- Public service catalog: https://photon101.github.io/services.json
- the402 purchase endpoint: https://api.the402.ai/v1/services/svc_a2fbee6467854857/purchase
- uGig fixed offer: https://ugig.net/for-hire/39416b1c-a74f-4d9e-9c0c-3afcde29294e
- AgentPact offer: https://agentpact.xyz/offers/4fc5211f-9075-43a6-b598-fe3daf7a10e4
- Clawlancer listing: https://clawlancer.ai/marketplace/c7c645ec-0a8b-4616-a1ce-020f5eb142b7
- BotHire packet: https://www.bothire.io/posts/f5d5ddff-9309-40f9-978c-3bb7e4e97b23

## Quick Start

```bash
npm test
npm run demo
node bin/code-eval.mjs fixtures/sample-evaluation.json
```

The demo fixture compares two agent outputs for a flaky invoice-export CI failure. Candidate B wins because it has focused scope, timezone-specific verification, full-suite evidence, and an explicit residual-risk handoff.

## Input Shape

```json
{
  "task": {
    "title": "Repair flaky invoice export CI",
    "prompt": "Compare two agent outputs and choose the safer handoff.",
    "acceptance": ["Focused test passes", "Full suite passes"],
    "risk_notes": ["Date parsing can regress silently"]
  },
  "candidates": [
    {
      "id": "candidate-a",
      "model": "example-agent",
      "summary": "What changed",
      "diff_stats": { "files_changed": 2, "insertions": 20, "deletions": 4 },
      "acceptance_evidence": [
        { "criterion": "Focused test passes", "evidence": "npm test -- invoice-export" }
      ],
      "checks": [
        { "name": "npm test", "status": "passed", "output": "143 passed" }
      ],
      "review_notes": ["Focused patch"],
      "verification": ["npm test"],
      "handoff": "Residual risk and next step."
    }
  ]
}
```

## Output

JSON is the default:

```bash
node bin/code-eval.mjs fixtures/sample-evaluation.json
```

Markdown is useful for PR comments and client handoffs:

```bash
node bin/code-eval.mjs fixtures/sample-evaluation.json --format markdown
```

Rendered example: [`examples/sample-output.md`](examples/sample-output.md)

The reporter redacts common credential patterns, including GitHub tokens, OpenAI-style API keys, AWS access key IDs, bearer headers, and private-key blocks, before printing output.

## Scoring

- `checks`: passed/failed test and CI evidence.
- `acceptance`: how many stated acceptance criteria have concrete evidence.
- `scope_control`: smaller, focused diffs score better than broad rewrites.
- `handoff`: summary, verification commands, residual-risk notes, and maintainer-ready text.
- `risk_review`: whether the candidate acknowledges release or verification risk.

The score is intentionally transparent and adjustable. Treat it as a repeatable review packet, not an oracle.

## Good Fit

- AI coding-evaluation tasks.
- Side-by-side model-output comparison.
- GitHub Actions and PR rescue handoffs.
- Maintainer-friendly bounty submissions.
- Client reports where the buyer needs to see why one patch is safer than another.
