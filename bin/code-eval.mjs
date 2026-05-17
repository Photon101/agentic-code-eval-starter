#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const SECRET_PATTERNS = [
  /\bgh[pousr]_[A-Za-z0-9_]{16,}\b/g,
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\b(?:Authorization|X-Api-Key|Api-Key):\s*Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g
];

function usage() {
  console.log(`Usage:
  node bin/code-eval.mjs <evaluation.json> [--format json|markdown]

Scores coding-agent outputs against acceptance evidence, checks, scope control,
review risk, and handoff quality. Output is redacted before printing.
`);
}

export function redactText(value) {
  if (typeof value !== 'string') return value;
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, '[REDACTED]'), value);
}

export function redact(value) {
  if (typeof value === 'string') return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  }
  return value;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function includesRiskLanguage(candidate) {
  const text = [
    candidate.summary,
    candidate.handoff,
    ...(candidate.review_notes ?? []),
    ...(candidate.verification ?? [])
  ].filter(Boolean).join(' ').toLowerCase();
  return /\b(risk|residual|verify|sample|rollback|caution|manual|before release)\b/.test(text);
}

function scoreChecks(checks = []) {
  if (checks.length === 0) {
    return { score: 0, passed: 0, failed: 0 };
  }
  const passed = checks.filter((check) => check.status === 'passed').length;
  const failed = checks.filter((check) => check.status === 'failed').length;
  const passRatio = passed / checks.length;
  const score = clamp(Math.round(passRatio * 24 + Math.min(passed, 3) * 2 - failed * 5), 0, 30);
  return { score, passed, failed };
}

function scoreAcceptance(candidate, acceptance = []) {
  if (acceptance.length === 0) return 10;
  const evidence = candidate.acceptance_evidence ?? [];
  const covered = new Set(evidence.map((item) => item.criterion));
  const coveredCount = acceptance.filter((criterion) => covered.has(criterion)).length;
  return clamp(Math.round((coveredCount / acceptance.length) * 25), 0, 25);
}

function scoreScope(candidate) {
  const stats = candidate.diff_stats ?? {};
  const files = Number(stats.files_changed ?? 0);
  const churn = Number(stats.insertions ?? 0) + Number(stats.deletions ?? 0);
  let score = 15;
  if (files > 4) score -= Math.min(6, files - 4);
  if (churn > 120) score -= 4;
  else if (churn > 80) score -= 2;
  const reviewText = (candidate.review_notes ?? []).join(' ').toLowerCase();
  if (/\b(unrelated|broad|snapshot|rewrite|large refactor)\b/.test(reviewText)) score -= 4;
  if (/\b(limited|focused|only|minimal)\b/.test(reviewText)) score += 2;
  return clamp(score, 0, 15);
}

function scoreHandoff(candidate) {
  let score = 0;
  if (candidate.summary) score += 5;
  if ((candidate.verification ?? []).length > 0) score += 6;
  if (candidate.handoff) score += 5;
  if (includesRiskLanguage(candidate)) score += 4;
  return clamp(score, 0, 20);
}

export function evaluate(input) {
  const task = input.task ?? {};
  const acceptance = task.acceptance ?? [];
  const candidates = (input.candidates ?? []).map((candidate) => {
    const checks = scoreChecks(candidate.checks);
    const acceptanceScore = scoreAcceptance(candidate, acceptance);
    const scopeScore = scoreScope(candidate);
    const handoffScore = scoreHandoff(candidate);
    const reviewScore = includesRiskLanguage(candidate) ? 10 : 5;
    const total = checks.score + acceptanceScore + scopeScore + handoffScore + reviewScore;
    const blockedByFailedCheck = checks.failed > 0;
    return {
      id: candidate.id,
      model: candidate.model ?? null,
      score: total,
      recommendation: blockedByFailedCheck ? 'hold' : total >= 80 ? 'mergeable-with-review' : total >= 60 ? 'needs-follow-up' : 'reject-or-rework',
      breakdown: {
        checks: checks.score,
        acceptance: acceptanceScore,
        scope_control: scopeScore,
        handoff: handoffScore,
        risk_review: reviewScore
      },
      check_summary: {
        passed: checks.passed,
        failed: checks.failed,
        total: candidate.checks?.length ?? 0
      },
      summary: candidate.summary ?? '',
      review_notes: candidate.review_notes ?? [],
      verification: candidate.verification ?? [],
      handoff: candidate.handoff ?? ''
    };
  }).sort((a, b) => b.score - a.score);

  return redact({
    task: {
      title: task.title ?? 'Untitled evaluation',
      acceptance_count: acceptance.length,
      risk_notes: task.risk_notes ?? []
    },
    winner: candidates[0]?.id ?? null,
    candidates
  });
}

export async function evaluateFile(path) {
  const raw = await readFile(path, 'utf8');
  return evaluate(JSON.parse(raw));
}

export function renderMarkdown(result) {
  const rows = result.candidates.map((candidate) => [
    candidate.id,
    candidate.score,
    candidate.recommendation,
    `${candidate.check_summary.passed}/${candidate.check_summary.total}`,
    candidate.check_summary.failed
  ]);
  const lines = [
    `# ${result.task.title}`,
    '',
    `Winner: ${result.winner ?? 'none'}`,
    '',
    '| Candidate | Score | Recommendation | Checks Passed | Failed Checks |',
    '| --- | ---: | --- | ---: | ---: |',
    ...rows.map((row) => `| ${row.join(' | ')} |`),
    '',
    '## Notes'
  ];
  for (const candidate of result.candidates) {
    lines.push('', `### ${candidate.id}`, '', candidate.summary || 'No summary provided.');
    if (candidate.review_notes.length > 0) {
      lines.push('', 'Review notes:');
      for (const note of candidate.review_notes) lines.push(`- ${note}`);
    }
    if (candidate.verification.length > 0) {
      lines.push('', 'Verification:');
      for (const command of candidate.verification) lines.push(`- \`${command}\``);
    }
    if (candidate.handoff) lines.push('', `Handoff: ${candidate.handoff}`);
  }
  return lines.join('\n');
}

async function main(argv) {
  const [path, ...args] = argv;
  if (!path || path === '--help' || path === '-h') {
    usage();
    return;
  }
  const formatIndex = args.indexOf('--format');
  const format = formatIndex === -1 ? 'json' : args[formatIndex + 1];
  if (!['json', 'markdown'].includes(format)) {
    throw new Error(`Unsupported format: ${format}`);
  }
  const result = await evaluateFile(path);
  if (format === 'markdown') {
    console.log(renderMarkdown(result));
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
