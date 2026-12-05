import { describe, it, expect, vi } from 'vitest';
import { confirmPreview } from '@chrischall/mcp-utils/test';
import { registerFeedbackTools } from '../src/tools/feedback.js';
import { writeHarness } from './_write-harness.js';

const harness = () => writeHarness(registerFeedbackTools);

const givePlan = (revision = 'rev-1') => ({
  input: { to: 'Pat', feedback: 'Great work' },
  preview: { action: 'give' as const, to: 'Pat Doe', feedback: 'Great work', visibility: ['Shared: Share with others'] },
  revision,
});

const requestPlan = (revision = 'rev-1') => ({
  input: { from: ['Sam'], questions: ['How did I do?'] },
  preview: {
    action: 'request' as const,
    about: 'yourself',
    from: ['Sam Roe'],
    questions: ['How did I do?'],
    visibility: [],
  },
  revision,
});

describe.each([
  ['workday_give_feedback', { to: 'Pat', feedback: 'Great work' }, 'planGiveFeedback', 'applyGiveFeedback', givePlan, 'Pat Doe'],
  ['workday_request_feedback', { from: ['Sam'], questions: ['How did I do?'] }, 'planRequestFeedback', 'applyRequestFeedback', requestPlan, 'Sam Roe'],
] as const)('%s — confirm-token gated', (name, args, planFn, applyFn, makePlan, shown) => {
  it('is a declared, non-destructive write', async () => {
    const { annotations } = await harness();
    expect(await annotations(name)).toMatchObject({ readOnlyHint: false, destructiveHint: false });
  });

  it('phase 1 returns a preview and a token, and sends NOTHING', async () => {
    const { client, h } = await harness();
    vi.spyOn(client, planFn).mockResolvedValue(makePlan() as never);
    const apply = vi.spyOn(client, applyFn);
    const res = await confirmPreview(h, name, { ...args });
    expect(JSON.stringify(res.preview)).toContain(shown);
    expect(apply).not.toHaveBeenCalled();
  });

  it('phase 2 with the token sends exactly once, and the token cannot be reused', async () => {
    const { client, h, json, text } = await harness();
    vi.spyOn(client, planFn).mockResolvedValue(makePlan() as never);
    const apply = vi
      .spyOn(client, applyFn)
      .mockResolvedValue({ ...makePlan().preview, verified: true, verification: 'ok' } as never);
    const { confirmToken } = await confirmPreview(h, name, { ...args });
    const res = await json(name, { ...args, confirmToken });
    await text(name, { ...args, confirmToken });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(res)).toContain('"verified":true');
  });

  it.runIf(name === 'workday_request_feedback')('tells the model to ask who should see feedback about someone else', async () => {
    const { description } = await harness();
    expect(await description(name)).toMatch(/ask the user whether .* should see/i);
  });

  it('passes `sharing` through to the plan', async () => {
    const { client, text } = await harness();
    const planSpy = vi.spyOn(client, planFn).mockResolvedValue(makePlan() as never);
    await text(name, { ...args, sharing: 'confidential' });
    expect(planSpy.mock.calls[0]![0]).toMatchObject({ sharing: 'confidential' });
  });

  it.runIf(name === 'workday_request_feedback')('passes `fill` through to the plan', async () => {
    const { client, text } = await harness();
    const planSpy = vi.spyOn(client, planFn).mockResolvedValue(makePlan() as never);
    await text(name, { ...args, template: 'aspiring', fill: { 'ENTER BEHAVIOR': 'delegating' } });
    expect(planSpy.mock.calls[0]![0]).toMatchObject({ fill: { 'ENTER BEHAVIOR': 'delegating' } });
  });

  it('refuses a token when Workday now resolves the form differently', async () => {
    const { client, h, text } = await harness();
    const planSpy = vi.spyOn(client, planFn).mockResolvedValue(makePlan('rev-1') as never);
    const apply = vi.spyOn(client, applyFn);
    const { confirmToken } = await confirmPreview(h, name, { ...args });
    planSpy.mockResolvedValue(makePlan('rev-2') as never);
    await text(name, { ...args, confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });
});
