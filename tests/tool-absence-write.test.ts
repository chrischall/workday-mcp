import { describe, expect, it, vi } from 'vitest';
import { confirmPreview } from '@chrischall/mcp-utils/test';
import type { AbsenceReviewPlan } from '../src/client.js';
import { registerAbsenceTools } from '../src/tools/absence.js';
import { writeHarness } from './_write-harness.js';

const harness = () => writeHarness(registerAbsenceTools);
const TOOL = 'workday_review_absence_request';

const plan = (action: 'approve' | 'deny' = 'approve', revision = 'r1'): AbsenceReviewPlan => ({
  item: { employee: 'Avery Stone', title: 'Absence Request: Avery Stone', uri: '/acme/inst/780$11/rel-task/2997$697.htmld' },
  preview: {
    employee: 'Avery Stone',
    action,
    title: 'Absence Request: Avery Stone',
    dates: [{ date: '12/28/2026', type: 'Vacation', amount: 8, unit: 'Hours' }],
    types: ['Vacation'],
    total: '8 Hours',
  },
  revision,
});
const done = {
  employee: 'Avery Stone',
  action: 'approve' as const,
  stepStatus: 'Approved',
  awaitingYou: false,
  processHistory: [],
  verified: true,
  verification: 'ok',
};

describe('workday_get_absence_request', () => {
  it('lists when no request is named, fenced as untrusted', async () => {
    const { client, json, annotations } = await harness();
    vi.spyOn(client, 'listAbsenceRequests').mockResolvedValue({ requests: [{ employee: 'Avery Stone', title: 'x', uri: '/acme/x' }] });
    const res = await json('workday_get_absence_request');
    expect(res.untrusted_content).toBe(true);
    expect(JSON.stringify(res)).toContain('Avery Stone');
    expect(await annotations('workday_get_absence_request')).toMatchObject({ readOnlyHint: true });
  });

  it.each([[{}, 'actions', false], [{ category: 'archive', includeStatus: true }, 'archive', true]])('lists %j from %s', async (args, category, includeStatus) => {
    const { client, json } = await harness();
    const spy = vi.spyOn(client, 'listAbsenceRequests').mockResolvedValue({ requests: [] });
    await json('workday_get_absence_request', args);
    expect(spy).toHaveBeenCalledWith(category, { includeStatus });
  });

  it('keeps `requests` at the top level when the list is empty', async () => {
    const { client, json } = await harness();
    vi.spyOn(client as never as { absenceItems: () => unknown }, 'absenceItems').mockResolvedValue({ items: [] });
    const res = await json('workday_get_absence_request');
    expect(res).toMatchObject({ untrusted_content: true, requests: [] });
    expect(res.hint).toContain('category: "archive"');
    expect(res).not.toHaveProperty('data');
  });

  it('reads the one named', async () => {
    const { client, json } = await harness();
    const spy = vi.spyOn(client, 'getAbsenceRequest').mockResolvedValue({ employee: 'Avery Stone' } as never);
    await json('workday_get_absence_request', { request: 'Avery', includeControls: true, effective: '2026-12-09' });
    expect(spy).toHaveBeenCalledWith('Avery', { includeControls: true, effective: '2026-12-09' });
  });

  it('refuses an effective date with no request, or one that is not a date', async () => {
    const { client, h } = await harness();
    const spy = vi.spyOn(client, 'listAbsenceRequests');
    for (const effective of ['2026-12-09', '12/09/2026']) {
      const res = await h.callTool('workday_get_absence_request', { effective }).catch((e: Error) => ({ isError: true, e }));
      expect(res.isError).toBe(true);
    }
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('workday_review_absence_request — confirm-token gated', () => {
  const ARGS = { request: 'Avery', action: 'approve' };

  it('is a declared, destructive write', async () => {
    expect(await (await harness()).annotations(TOOL)).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });

  it('previews employee, dates, type, total and action, and writes nothing', async () => {
    const { client, h } = await harness();
    vi.spyOn(client, 'planAbsenceReview').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyAbsenceReview');
    const preview = JSON.stringify((await confirmPreview(h, TOOL, ARGS)).preview);
    for (const s of ['Avery Stone', '12/28/2026', 'Vacation', '8 Hours', 'approve', 'not yet been exercised']) expect(preview).toContain(s);
    expect(apply).not.toHaveBeenCalled();
  });

  it('writes once with the token', async () => {
    const { client, h, json } = await harness();
    vi.spyOn(client, 'planAbsenceReview').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyAbsenceReview').mockResolvedValue(done);
    const { confirmToken } = await confirmPreview(h, TOOL, ARGS);
    expect(JSON.stringify(await json(TOOL, { ...ARGS, confirmToken }))).toContain('Approved');
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another state of the request', plan('approve', 'r2'), ARGS],
    ['another action', plan('deny'), { ...ARGS, action: 'deny', comment: 'no' }],
    ['another comment', plan(), { ...ARGS, comment: 'added' }],
    ['another effective date', plan(), { ...ARGS, effective: '2026-12-28' }],
  ])('refuses a token minted for %s', async (_n, next, args) => {
    const { client, h, text } = await harness();
    const spy = vi.spyOn(client, 'planAbsenceReview').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyAbsenceReview').mockResolvedValue(done);
    const { confirmToken } = await confirmPreview(h, TOOL, ARGS);
    spy.mockResolvedValue(next);
    await text(TOOL, { ...args, confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });

  it('surfaces a refusal from the preview step', async () => {
    const { client, text } = await harness();
    vi.spyOn(client, 'planAbsenceReview').mockRejectedValue(new Error('no longer awaits you'));
    expect(await text(TOOL, ARGS)).toContain('no longer awaits you');
  });
});
