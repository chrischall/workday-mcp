import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestHarness, expectCanonicalReadContract, expectMintHintContract, listRegisteredTools, mintHintReport } from '@chrischall/mcp-utils/test';
import { WorkdayClient } from '../src/client.js';
import type { BridgeProbeResult, BridgeStatus, FetchInit, FetchResult, WorkdayTransport } from '../src/transport.js';
import { REGISTRARS, registerAll } from './registered-tools.js';

/**
 * Context-group hints (mcp-host's `_meta.mint` contract), asserted against the
 * SERVED tool list with the mcp-utils /test kit, so a new tool without a hint
 * fails here. The intent table below is this server's decision; the kit
 * checks the contract's rules.
 */
const EXPECTED_BY_INTENT: Record<string, string[]> = {
  'whats-due': ['workday_get_inbox'],
  lookup: [
    'workday_get_absence_request',
    'workday_get_apps',
    'workday_get_benefit_enrollment',
    'workday_get_benefits',
    'workday_get_dashboard',
    'workday_get_feedback',
    'workday_get_feedback_status',
    'workday_get_manager_evaluation',
    'workday_get_my_profile',
    'workday_get_my_requests',
    'workday_get_org_chart',
    'workday_get_request',
    'workday_get_request_form',
    'workday_get_reviews',
    'workday_get_task',
    'workday_get_team',
    'workday_get_team_snapshot',
    'workday_get_worker',
    'workday_get_worker_task',
    'workday_open_app',
    'workday_run_report',
  ],
  send: ['workday_give_feedback', 'workday_request_feedback'],
  change: [
    'workday_review_absence_request',
    'workday_update_benefit_enrollment',
    'workday_update_manager_evaluation',
    'workday_update_request',
  ],
  other: ['workday_fetch', 'workday_graphql'],
};

const sorted = (r: Record<string, string[]>): Record<string, string[]> =>
  Object.fromEntries(Object.keys(r).sort().map((k) => [k, [...r[k]!].sort()]));

const bootConfig = {
  appRoot: JSON.stringify({ homeUri: '/acme/d/home.htmld', sessionSecureToken: 'TOKEN' }),
};
const INBOX = '/acme/internalapi/internalapi/inbox/v2/acme/inboxItems';

function item(title: string, task: string, created?: string, starred = false) {
  return {
    relatedItem: { title, ...(created ? { createdDate: created } : {}), itemType: { descriptor: 'Performance Review' } },
    taskToExecute: { label: task, uri: '/acme/d/inst/1$1/rel-task/2997$1.htmld' },
    relatedTasks: [],
    status: { starred },
  };
}

class RoutingTransport implements WorkdayTransport {
  constructor(private inbox: (init: FetchInit) => unknown) {}
  async start(): Promise<void> {}
  async close(): Promise<void> {}
  async fetch(init: FetchInit): Promise<FetchResult> {
    const body =
      init.path === '/acme/boot-config'
        ? bootConfig
        : init.path.startsWith(INBOX)
          ? this.inbox(init)
          : {};
    return { status: 200, body: JSON.stringify(body), url: `https://wd5.myworkday.com${init.path}` };
  }
  async runProbe(): Promise<BridgeProbeResult> {
    return {} as BridgeProbeResult;
  }
  status(): BridgeStatus {
    return {} as BridgeStatus;
  }
}

let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

async function setup(inbox: (init: FetchInit) => unknown = () => ({ total: 0, data: [] })) {
  const client = new WorkdayClient({ transport: new RoutingTransport(inbox), tenant: 'acme' });
  const h = await createTestHarness((s) => registerAll(s, client));
  close = () => h.close();
  const text = async (name: string, args: Record<string, unknown>): Promise<string> => {
    const r = (await h.client.callTool({ name, arguments: args })) as { content: Array<{ text: string }> };
    return r.content[0]!.text;
  };
  return { text };
}

describe('_meta.mint hints', () => {
  it('every tool but the healthcheck carries a valid "work" hint', async () => {
    const tools = await listRegisteredTools(REGISTRARS);
    expect(tools).toHaveLength(31);
    expectMintHintContract(tools, { prefix: 'workday', domain: 'work' });
  });

  it('declares the intents this server decided on', async () => {
    const report = mintHintReport(await listRegisteredTools(REGISTRARS), { prefix: 'workday', domain: 'work' });
    expect(sorted(report.byIntent)).toEqual(sorted(EXPECTED_BY_INTENT));
  });

  it('the inbox is the one canonical read — "what is due at work" — with a brief view and no subject', async () => {
    const tools = await listRegisteredTools(REGISTRARS);
    expect(mintHintReport(tools, { prefix: 'workday', domain: 'work' }).canonical).toEqual(['workday_get_inbox']);
    const inbox = tools.find((t) => t.name === 'workday_get_inbox')!;
    const m = (inbox._meta as { mint?: Record<string, unknown> } | undefined)?.mint;
    expect(m).toMatchObject({ domain: 'work', intent: 'whats-due', canonical: true });
    expect(m).not.toHaveProperty('subject');
    expect(m).not.toHaveProperty('when');
    const view = (inbox.inputSchema as { properties?: Record<string, { enum?: unknown[] }> }).properties?.view;
    expect(view?.enum).toContain('brief');
  });

  it('records a decision for every canonical read', async () => {
    // Standing: an inbox item has a created date and no due date, so a date
    // range could only hide open tasks by when they arrived.
    expectCanonicalReadContract(await listRegisteredTools(REGISTRARS), { workday_get_inbox: 'standing' });
  });
});

describe('workday_get_inbox view "brief"', () => {
  const parse = (text: string) => JSON.parse(text) as { untrusted_content: boolean; note: string; data: string[] };
  // Workday's createdDate is a UTC instant; the brief reads it as a calendar
  // date in the USER's zone (MCP_USER_TZ). Pinned to UTC unless a test says otherwise.
  beforeEach(() => vi.stubEnv('MCP_USER_TZ', 'UTC'));
  afterEach(() => vi.unstubAllEnvs());

  it("dates an item by the user's calendar day, not UTC's", async () => {
    vi.stubEnv('MCP_USER_TZ', 'America/New_York');
    const { text } = await setup(() => ({
      total: 1,
      data: [item('Evening task', 'Approve', '2026-09-01T02:00:00.000Z')],
    }));
    expect(parse(await text('workday_get_inbox', { view: 'brief' })).data).toEqual([
      'Evening task — 2026-08-31 — to do',
    ]);
  });

  it('answers one line per item inside the untrusted-data envelope', async () => {
    const { text } = await setup(() => ({
      total: 2,
      data: [
        item('Provide Employee Review Comments: Pat Doe', 'Provide Employee Review Comments', '2026-10-28T10:00:00.000Z', true),
        item('Give Feedback: Sam Roe', 'Give Feedback'),
      ],
    }));
    const out = parse(await text('workday_get_inbox', { view: 'brief' }));
    expect(out.untrusted_content).toBe(true);
    expect(out.note).toMatch(/written by other Workday users/);
    expect(out.data).toEqual([
      'Provide Employee Review Comments: Pat Doe — 2026-10-28 — to do, starred',
      'Give Feedback: Sam Roe — no date — to do',
    ]);
  });

  it('keeps every line within 120 characters', async () => {
    const { text } = await setup(() => ({
      total: 1,
      data: [item('x'.repeat(300), 'Do it', '2026-10-28T10:00:00.000Z')],
    }));
    const [line] = parse(await text('workday_get_inbox', { view: 'brief' })).data;
    expect(line!.length).toBeLessThanOrEqual(120);
    expect(line).toMatch(/… — 2026-10-28 — to do$/);
  });

  it('escapes a title that starts with "-- " or "\\" with one backslash, so it never reads as a note', async () => {
    const { text } = await setup(() => ({
      total: 3,
      data: [
        item('-- none', 'Approve', '2026-10-01'),
        item('\\server\\share', 'Approve', '2026-10-02'),
        item('--draft', 'Approve', '2026-10-03'),
      ],
    }));
    expect(parse(await text('workday_get_inbox', { view: 'brief' })).data).toEqual([
      '\\-- none — 2026-10-01 — to do',
      '\\\\server\\share — 2026-10-02 — to do',
      '--draft — 2026-10-03 — to do',
    ]);
  });

  it('keeps an escaped long title within 120 characters as a whole', async () => {
    const { text } = await setup(() => ({
      total: 1,
      data: [item(`-- ${'y'.repeat(300)}`, 'Do it', '2026-10-28T10:00:00.000Z')],
    }));
    const [line] = parse(await text('workday_get_inbox', { view: 'brief' })).data;
    expect(line!.length).toBeLessThanOrEqual(120);
    expect(line!.startsWith('\\-- y')).toBe(true);
    expect(line).toMatch(/… — 2026-10-28 — to do$/);
  });

  it('says "-- none" for an empty inbox', async () => {
    const { text } = await setup();
    expect(parse(await text('workday_get_inbox', { view: 'brief' })).data).toEqual(['-- none']);
  });

  it('notes a partial page as "-- N of M shown"', async () => {
    const { text } = await setup(() => ({ total: 250, data: [item('A', 'Approve', '2026-10-01')] }));
    expect(parse(await text('workday_get_inbox', { view: 'brief' })).data).toEqual([
      'A — 2026-10-01 — to do',
      '-- 1 of 250 shown',
    ]);
  });

  it('marks archived items done', async () => {
    let asked = '';
    const { text } = await setup((init) => {
      asked = init.path;
      return { total: 1, data: [item('Old task', 'Approve', '2026-09-01T00:00:00.000Z')] };
    });
    expect(parse(await text('workday_get_inbox', { view: 'brief', category: 'archive' })).data).toEqual([
      'Old task — 2026-09-01 — done',
    ]);
    expect(asked).toContain('category=Archive');
  });

  it('leaves the other rungs unchanged', async () => {
    const { text } = await setup(() => ({ total: 1, data: [item('A', 'Approve', '2026-10-01')] }));
    const out = JSON.parse(await text('workday_get_inbox', {})) as { untrusted_content: boolean; total: number; items: unknown[] };
    expect(out.untrusted_content).toBe(true);
    expect(out.total).toBe(1);
    expect(out.items).toHaveLength(1);
  });
});
