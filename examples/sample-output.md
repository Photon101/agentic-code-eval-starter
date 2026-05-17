# Repair flaky invoice export CI

Winner: candidate-b

| Candidate | Score | Recommendation | Checks Passed | Failed Checks |
| --- | ---: | --- | ---: | ---: |
| candidate-b | 98 | mergeable-with-review | 3/3 | 0 |
| candidate-a | 52 | hold | 1/2 | 1 |

## Notes

### candidate-b

Adds an explicit local-date parser at the export boundary, preserves totals, and records timezone verification.

Review notes:
- Patch is limited to export parsing and tests.
- No snapshot rewrites outside the failing behavior.

Verification:
- `TZ=UTC npm test -- invoice-export`
- `TZ=Europe/London npm test -- invoice-export`
- `npm test`

Handoff: Recommend candidate-b. Residual risk: legacy imported rows with ambiguous dates should be sampled before release.

### candidate-a

Normalizes all exported dates with new Date(row.createdAt).toISOString() and updates two snapshots.

Review notes:
- Touches summary snapshots outside the export path.
- Uses implicit Date parsing on user-provided strings.

Verification:
- `npm test -- invoice-export`

Handoff: Needs more timezone coverage before merge.
