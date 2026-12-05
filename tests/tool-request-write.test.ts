import { describe, it, expect, vi, beforeEach } from 'vitest';
import { confirmPreview } from '@chrischall/mcp-utils/test';
import { registerRequestTools } from '../src/tools/requests.js';
import { writeHarness } from './_write-harness.js';

const harness = () => writeHarness(registerRequestTools);

const plan = (revision = 'rev-1') => ({
  request: '20447$1',
  uri: '/acme/inst/20447$1/rel-task/2997$12874.htmld',
  model: {} as never,
  steps: [{ _eventId_submit: '1579' }],
  preview: {
    request: '20447$1',
    action: 'submit' as const,
    changes: [{ number: 3, question: 'Organization Impact', from: null, to: 'Leads 4' }],
  },
  revision,
});


describe('workday_update_request — confirm-token gated', () => {
  beforeEach(() => vi.unstubAllEnvs());

  it('is a declared write', async () => {
    const { annotations } = await harness();
    expect(await annotations('workday_update_request')).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
  });

  it('phase 1 returns a preview and a token, and writes NOTHING', async () => {
    const { client, h } = await harness();
    vi.spyOn(client, 'planRequestUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyRequestUpdate');
    const res = await confirmPreview(h, 'workday_update_request', { request: '20447$1', answers: { '3': 'Leads 4' }, action: 'submit' });
    expect(JSON.stringify(res.preview)).toContain('Organization Impact');
    expect(JSON.stringify(res.preview)).toContain('Leads 4');
    expect(apply).not.toHaveBeenCalled();
  });

  it('phase 2 with the token writes exactly once', async () => {
    const { client, h, json } = await harness();
    vi.spyOn(client, 'planRequestUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyRequestUpdate').mockResolvedValue({
      request: '20447$1',
      action: 'submit',
      changes: plan().preview.changes,
      verified: true,
      verification: 'submitted',
    });
    const args = { request: '20447$1', answers: { '3': 'Leads 4' }, action: 'submit' };
    const { confirmToken } = await confirmPreview(h, 'workday_update_request', args);
    const res = await json('workday_update_request', { ...args, confirmToken });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ verified: true });
  });

  it('refuses a token minted for a different state of the request', async () => {
    const { client, h, text } = await harness();
    const planSpy = vi.spyOn(client, 'planRequestUpdate').mockResolvedValue(plan('rev-1'));
    const apply = vi.spyOn(client, 'applyRequestUpdate');
    const args = { request: '20447$1', answers: { '3': 'Leads 4' }, action: 'submit' };
    const { confirmToken } = await confirmPreview(h, 'workday_update_request', args);
    planSpy.mockResolvedValue(plan('rev-2')); // someone edited the request in between
    const res = await text('workday_update_request', { ...args, confirmToken });
    expect(apply).not.toHaveBeenCalled();
    expect(res).toMatch(/DRAFT_CHANGED|changed/i);
  });

  it('refuses a token minted for different answers', async () => {
    const { client, h, text } = await harness();
    vi.spyOn(client, 'planRequestUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyRequestUpdate');
    const { confirmToken } = await confirmPreview(h, 'workday_update_request', {
      request: '20447$1',
      answers: { '3': 'Leads 4' },
      action: 'submit',
    });
    await text('workday_update_request', { request: '20447$1', answers: { '3': 'Leads 40' }, action: 'submit', confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });

  it('a token cannot be spent twice', async () => {
    const { client, h, text } = await harness();
    vi.spyOn(client, 'planRequestUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyRequestUpdate').mockResolvedValue({
      request: '20447$1',
      action: 'submit',
      changes: [],
      verified: true,
      verification: 'ok',
    });
    const args = { request: '20447$1', answers: { '3': 'Leads 4' }, action: 'submit' };
    const { confirmToken } = await confirmPreview(h, 'workday_update_request', args);
    await text('workday_update_request', { ...args, confirmToken });
    await text('workday_update_request', { ...args, confirmToken });
    expect(apply).toHaveBeenCalledTimes(1);
  });
});

describe('workday_get_request — read-only', () => {
  it('lists open requests when none is named, and never writes', async () => {
    const { client, json, annotations } = await harness();
    vi.spyOn(client, 'listOpenRequests').mockResolvedValue([{ request: '20447$1', title: 'Promotion' }]);
    const apply = vi.spyOn(client, 'applyRequestUpdate');
    const res = await json('workday_get_request', {});
    expect(JSON.stringify(res)).toContain('20447$1');
    expect(apply).not.toHaveBeenCalled();
    expect(await annotations('workday_get_request')).toMatchObject({ readOnlyHint: true });
  });
});
