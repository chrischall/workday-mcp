import { beforeAll, describe, expect, it } from 'vitest';
import { annotationViolations, listRegisteredTools, type ListedTool } from '@chrischall/mcp-utils/test';
import { REGISTRARS } from './registered-tools.js';

/**
 * Fleet annotation contract (the mcp-utils /test kit), read off the wire
 * (tools/list), not a hand-kept list. `destructiveHint` DEFAULTS TO TRUE
 * whenever readOnlyHint is false, so every write must CHOOSE, and no read may
 * claim to be destructive.
 *
 * workday-mcp's six writes are workday_update_request,
 * workday_update_benefit_enrollment, workday_give_feedback,
 * workday_request_feedback, workday_update_manager_evaluation and
 * workday_review_absence_request (all confirm-gated).
 */
let tools: ListedTool[];

beforeAll(async () => {
  tools = await listRegisteredTools(REGISTRARS);
});

describe('tool annotations', () => {
  it('covers the full surface (guards against a registrar being dropped here)', () => {
    expect(tools).toHaveLength(31);
  });

  it('meets the fleet annotation rules', () => {
    expect(annotationViolations(tools)).toEqual({
      missingReadOnly: [],
      missingOpenWorld: [],
      undeclaredDestructive: [],
      destructiveReads: [],
      // Known, pre-existing: workday_graphql declares idempotentHint: false on
      // a read. Pinned here so it can only change on purpose.
      nonIdempotentReads: ['workday_graphql'],
      nonBooleanHints: [],
    });
  });

  it('marks every tool open-world (all of them reach Workday through the browser bridge)', () => {
    expect(tools.filter((t) => t.annotations?.openWorldHint !== true).map((t) => t.name)).toEqual([]);
  });

  it('has exactly six writes — the confirm-gated request, benefits, feedback, evaluation and absence ones — and no other', () => {
    // A new write must be added here on purpose, with a confirmWrite gate and
    // a gate test (see tests/tool-request-write.test.ts).
    expect(tools.filter((t) => t.annotations?.readOnlyHint !== true).map((t) => t.name)).toEqual([
      'workday_update_request',
      'workday_update_benefit_enrollment',
      'workday_give_feedback',
      'workday_request_feedback',
      'workday_update_manager_evaluation',
      'workday_review_absence_request',
    ]);
  });
});
