import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, evaluateFile, redactText, renderMarkdown } from '../bin/code-eval.mjs';

test('selects the candidate with stronger checks and acceptance evidence', async () => {
  const result = await evaluateFile(new URL('../fixtures/sample-evaluation.json', import.meta.url));
  assert.equal(result.winner, 'candidate-b');
  assert.equal(result.candidates[0].recommendation, 'mergeable-with-review');
  assert.equal(result.candidates[1].recommendation, 'hold');
});

test('redacts common token patterns before output', () => {
  assert.equal(redactText('Authorization: Bearer abc.def.ghi'), '[REDACTED]');
  assert.equal(redactText('token ghp_exampleSecret1234567890'), 'token [REDACTED]');
});

test('renders markdown summary with winner and verification commands', async () => {
  const result = await evaluateFile(new URL('../fixtures/sample-evaluation.json', import.meta.url));
  const markdown = renderMarkdown(result);
  assert.match(markdown, /Winner: candidate-b/);
  assert.match(markdown, /TZ=Europe\/London npm test -- invoice-export/);
});

test('handles missing optional fields without throwing', () => {
  const result = evaluate({
    task: { title: 'Tiny task', acceptance: ['passes'] },
    candidates: [{ id: 'minimal' }]
  });
  assert.equal(result.winner, 'minimal');
  assert.equal(result.candidates[0].recommendation, 'reject-or-rework');
});
