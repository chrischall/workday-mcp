import { describe, it, expect, vi } from 'vitest';
import { confirmPreview } from '@chrischall/mcp-utils/test';
import { registerEvaluationTools } from '../src/tools/evaluation.js';
import { writeHarness } from './_write-harness.js';

const harness = () => writeHarness(registerEvaluationTools);

const plan = (action: 'save' | 'submit' = 'save', revision = 'rev-1') => ({
  uri: '/acme/inst/1007$9/rel-task/2997$274.htmld',
  preview: {
    employee: 'Pat Doe',
    action,
    changes: [{ section: 'Goals', from: null, to: 'Performing' }],
  },
  revision,
});

const result = {
  employee: 'Pat Doe',
  action: 'save' as const,
  changes: [{ section: 'Goals', from: null, to: 'Performing' }],
  descriptors: { Goals: 'Performing' },
  status: 'open' as const,
  verified: true,
  verification: 'ok',
};

const ARGS = { evaluation: 'Pat Doe', descriptors: { Goals: 'Performing' } };

describe('workday_get_manager_evaluation', () => {
  it('is read-only', async () => {
    expect(await (await harness()).annotations('workday_get_manager_evaluation')).toMatchObject({
      readOnlyHint: true,
    });
  });

  it('lists your open evaluations when no evaluation is named', async () => {
    const { client, json } = await harness();
    vi.spyOn(client, 'listManagerEvaluations').mockResolvedValue([
      { employee: 'Pat Doe', title: 'Manager Evaluation: 2026: Pat Doe', uri: '/acme/x.htmld' },
    ]);
    const res = await json('workday_get_manager_evaluation', {});
    expect(JSON.stringify(res)).toContain('Pat Doe');
    expect(res.untrusted_content).toBe(true);
  });
});

describe('workday_update_manager_evaluation — confirm-token gated', () => {
  it('is a declared, non-destructive write', async () => {
    expect(await (await harness()).annotations('workday_update_manager_evaluation')).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
  });

  it('defaults to save', async () => {
    const { client, h } = await harness();
    const planSpy = vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan());
    await confirmPreview(h, 'workday_update_manager_evaluation', ARGS);
    expect(planSpy.mock.calls[0]![2]).toBe('save');
  });

  it('phase 1 returns a preview and a token, and writes NOTHING', async () => {
    const { client, h } = await harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate');
    const res = await confirmPreview(h, 'workday_update_manager_evaluation', ARGS);
    expect(JSON.stringify(res.preview)).toContain('Pat Doe');
    expect(JSON.stringify(res.preview)).toContain('Performing');
    expect(apply).not.toHaveBeenCalled();
  });

  it('phase 2 with the token writes exactly once', async () => {
    const { client, h, json } = await harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
        const first = await confirmPreview(h, 'workday_update_manager_evaluation', ARGS);
    const second = await json('workday_update_manager_evaluation', { ...ARGS, confirmToken: first.confirmToken });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(second)).toContain('Performing');
  });

  it('refuses a token minted for another state of the evaluation', async () => {
    const { client, h, text } = await harness();
    const planSpy = vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('save', 'rev-1'));
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
        const first = await confirmPreview(h, 'workday_update_manager_evaluation', ARGS);
    planSpy.mockResolvedValue(plan('save', 'rev-2'));
    await text('workday_update_manager_evaluation', { ...ARGS, confirmToken: first.confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });

  it('refuses a save token replayed as a submit', async () => {
    const { client, h, text } = await harness();
    const planSpy = vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('save'));
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
        const first = await confirmPreview(h, 'workday_update_manager_evaluation', ARGS);
    planSpy.mockResolvedValue(plan('submit'));
    await text('workday_update_manager_evaluation', { ...ARGS, action: 'submit', confirmToken: first.confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });

  it('warns in the preview that a submit cannot be undone here', async () => {
    const { client, json } = await harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('submit'));
    const res = await json('workday_update_manager_evaluation', { ...ARGS, action: 'submit' });
    expect(JSON.stringify(res.preview)).toMatch(/People@TU|sent back/i);
  });
});
