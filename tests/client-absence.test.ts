import { describe, expect, it } from 'vitest';
import { WorkdayClient } from '../src/client.js';
import type { BridgeProbeResult, BridgeStatus, FetchInit, FetchResult, WorkdayTransport } from '../src/transport.js';
import {
  absenceInboxItem,
  BUTTONS,
  COMMENT,
  decidedSteps,
  DETAILS_URI,
  detailsPage,
  REVIEW_URI,
  reviewPage,
  type ReviewOptions,
  type Steps,
} from './absence-fixtures.js';

const FLOW = '/acme/flowController.htmld';

interface World {
  inbox: Array<Record<string, unknown>>;
  archive: Array<Record<string, unknown>>;
  review: ReviewOptions;
  status: string;
  /** The whole process history, in place of the default two steps. */
  steps?: Steps;
  posts: URLSearchParams[];
  /** What a POST answers; default: a change summary, and the commit succeeds. */
  onPost?: (p: URLSearchParams) => unknown;
  /** Status the step reads once committed. */
  becomes: string;
  stayInInbox?: boolean;
  noHistory?: boolean;
  inboxDownAfterCommit?: boolean;
  committed?: boolean;
  /** Every inbox page read, as "<category> <offset>". */
  pages?: string[];
  /** One request's details page; 'down' fails it, undefined is the default. */
  detail?: (path: string) => unknown;
  /** The inbox's own count, when it sent only part of itself. */
  inboxTotal?: number;
}

class Fake implements WorkdayTransport {
  constructor(private w: World) {}
  async start(): Promise<void> {}
  async close(): Promise<void> {}
  async runProbe(): Promise<BridgeProbeResult> {
    return {} as BridgeProbeResult;
  }
  status(): BridgeStatus {
    return {} as BridgeStatus;
  }
  async fetch(init: FetchInit): Promise<FetchResult> {
    const w = this.w;
    const ok = (b: unknown, status = 200): FetchResult => ({ status, body: JSON.stringify(b), url: `https://wd5.myworkday.com${init.path}` });
    if (init.path === '/acme/boot-config') return ok({ appRoot: JSON.stringify({ sessionSecureToken: 'INBOX' }) });
    if (init.path.includes('/inboxItems')) {
      if (w.committed && w.inboxDownAfterCommit) return ok({ error: 'down' }, 500);
      const archive = init.path.includes('category=Archive');
      const data = archive ? w.archive : w.inbox;
      const q = new URLSearchParams(init.path.split('?')[1]);
      const [offset, limit] = [Number(q.get('offset')), Number(q.get('limit'))];
      w.pages?.push(`${q.get('category')} ${offset}`);
      // As live: a limit over 100 is refused, and `total` counts everything.
      if (limit > 100) return ok({ error: 'limit' }, 400);
      return ok({ total: (archive ? undefined : w.inboxTotal) ?? data.length, data: data.slice(offset, offset + limit) });
    }
    if (init.method === 'GET' && /\/inst\/780\$\d+\//.test(init.path)) return ok(reviewPage(w.review));
    if (init.method === 'GET' && /\/inst\/795\$\d+\//.test(init.path)) {
      const own = w.detail?.(init.path);
      if (own !== undefined) return own === 'down' ? ok({ error: 'down' }, 500) : ok(own);
      return ok(w.noHistory ? { widget: 'root', title: 'Absence Request', body: { widget: 'vbox', children: [] } } : detailsPage(w.status, undefined, w.steps));
    }
    if (init.method === 'POST' && init.path === FLOW) {
      const p = new URLSearchParams(String(init.body));
      w.posts.push(p);
      const custom = w.onPost?.(p);
      if (custom !== undefined) return ok(custom);
      if (p.has('_eventId_submit')) {
        w.committed = true;
        w.status = w.becomes;
        if (!w.stayInInbox) w.inbox = w.inbox.slice(1);
        return ok({ widget: 'root', body: { widget: 'vbox', children: [] } });
      }
      return ok({ widget: 'changeSummary', changes: [] });
    }
    return ok('not found', 404);
  }
}

function setup(over: Partial<World> = {}) {
  const w: World = {
    inbox: [absenceInboxItem('Avery Stone', '11'), absenceInboxItem('Blake Reed', '12')],
    archive: [],
    review: {},
    status: 'Awaiting Action',
    becomes: 'Approved',
    posts: [],
    ...over,
  };
  const client = new WorkdayClient({ transport: new Fake(w), tenant: 'acme', host: 'wd5.myworkday.com' });
  return { w, client };
}

/** A post without the token and request id every step carries. */
const step = (p: URLSearchParams) => {
  const { sessionSecureToken, clientRequestID, ...rest } = Object.fromEntries(p);
  expect(sessionSecureToken).toBe('SECRET-TOKEN');
  expect(clientRequestID).toBeTruthy();
  return rest;
};

describe('listAbsenceRequests', () => {
  it('lists only absence requests whose task is Review', async () => {
    const other = { ...absenceInboxItem('X', '13') } as Record<string, any>;
    other.relatedItem = { title: 'Expense Report: Casey Moss', itemType: { descriptor: 'Expense Report' } };
    const { client } = setup({ inbox: [absenceInboxItem('Avery Stone', '11'), other, absenceInboxItem('Morgan Lane', '14', 'Revise')] });
    expect(await client.listAbsenceRequests()).toEqual({
      requests: [
        {
          employee: 'Avery Stone',
          title: 'Absence Request: Avery Stone',
          created: '2026-12-01T15:00:00.000Z',
          uri: REVIEW_URI,
          detailsUri: DETAILS_URI,
        },
      ],
    });
  });

  it('gives the effective date', async () => {
    const { client } = setup({ inbox: [absenceInboxItem('Avery Stone', '11', 'Review', '2026-12-28T08:00:00.000Z')] });
    expect((await client.listAbsenceRequests()).requests[0]).toMatchObject({ effective: '2026-12-28T08:00:00.000Z' });
  });

  it('points to the archive when nothing awaits you', async () => {
    const { client } = setup({ inbox: [], archive: [absenceInboxItem('Avery Stone', '11')] });
    const res = await client.listAbsenceRequests();
    expect(res.requests).toEqual([]);
    expect(res.hint).toMatch(/no absence requests are awaiting your review.*category: "archive"/is);
  });

  it('says so when only part of the inbox was searched', async () => {
    const { client } = setup({ inbox: [], inboxTotal: 140 });
    const res = await client.listAbsenceRequests();
    expect(res.incomplete).toEqual({ shown: 0, total: 140 });
    expect(res.hint).toMatch(/0 of your 140 inbox items/);
  });

  it('lists handled requests from the archive, whatever their task, with no hint', async () => {
    const { client, w } = setup({
      archive: [absenceInboxItem('Casey Moss', '21', 'View', '2026-12-09T08:00:00.000Z')],
    });
    expect(await client.listAbsenceRequests('archive')).toEqual({
      requests: [
        {
          employee: 'Casey Moss',
          title: 'Absence Request: Casey Moss',
          created: '2026-12-01T15:00:00.000Z',
          effective: '2026-12-09T08:00:00.000Z',
          uri: '/acme/inst/780$21/rel-task/2997$697.htmld',
          detailsUri: '/acme/inst/795$21/rel-task/2997$3463.htmld',
        },
      ],
    });
    expect(w.posts).toEqual([]);
  });

  it('adds no hint to an empty archive', async () => {
    expect(await setup().client.listAbsenceRequests('archive')).toEqual({ requests: [] });
  });
});

const many = (n: number, from = 100) => Array.from({ length: n }, (_, i) => absenceInboxItem(`Person ${from + i}`, String(from + i)));

describe('inbox paging', () => {
  it('reads past the first 100 items', async () => {
    const { client, w } = setup({ archive: [...many(130), absenceInboxItem('Casey Moss', '21')], pages: [] });
    const res = await client.listAbsenceRequests('archive');
    expect(res.requests).toHaveLength(131);
    expect(res).not.toHaveProperty('incomplete');
    expect(w.pages).toEqual(['Archive 0', 'Archive 100']);
    expect(await client.getAbsenceRequest('Casey Moss')).toMatchObject({ employee: 'Casey Moss' });
  });

  it('lists an item once when it moves to the next page between reads', async () => {
    const { client } = setup({ archive: [...many(100), absenceInboxItem('Person 199', '199'), absenceInboxItem('Casey Moss', '21')] });
    expect((await client.listAbsenceRequests('archive')).requests).toHaveLength(101);
  });

  it('stops at 500 items and says the search was partial, archive included', async () => {
    const { client, w } = setup({ inbox: [], archive: many(620), pages: [] });
    expect((await client.listAbsenceRequests('archive')).incomplete).toEqual({ shown: 500, total: 620 });
    expect(w.pages).toHaveLength(5);
    await expect(client.getAbsenceRequest('Casey Moss')).rejects.toThrow(/No absence request.*Only 500 of the 620 items in your archive were searched/s);
  });
});

describe('listAbsenceRequests with statuses', () => {
  const at = (n: string) => (path: string) => path.includes(`795$${n}/`);

  it('reads no request pages unless asked', async () => {
    const { client } = setup({ archive: many(1), detail: () => 'down' });
    expect((await client.listAbsenceRequests('archive')).requests[0]).not.toHaveProperty('status');
  });

  it('gives each request the status its own page shows', async () => {
    const { client, w } = setup({
      archive: [absenceInboxItem('Avery Stone', '11'), absenceInboxItem('Casey Moss', '21')],
      detail: (p) => detailsPage(undefined, undefined, decidedSteps(at('21')(p) ? 'Denied' : 'Approved')),
    });
    const res = await client.listAbsenceRequests('archive', { includeStatus: true });
    expect(res.requests.map((r) => [r.employee, r.status])).toEqual([['Avery Stone', 'Approved'], ['Casey Moss', 'Denied']]);
    expect(res).not.toHaveProperty('statusesRead');
    expect(w.posts).toEqual([]);
  });

  it('keeps the list when one page fails, and says which', async () => {
    const { client } = setup({
      archive: [absenceInboxItem('Avery Stone', '11'), absenceInboxItem('Casey Moss', '21')],
      detail: (p) => (at('21')(p) ? 'down' : undefined),
      status: 'Approved',
    });
    const [a, b] = (await client.listAbsenceRequests('archive', { includeStatus: true })).requests;
    expect(a).toMatchObject({ status: 'Approved' });
    expect(b).not.toHaveProperty('status');
    expect(b!.statusError).toMatch(/500/);
  });

  it('says when a page shows no status', async () => {
    const { client } = setup({ archive: many(1), noHistory: true });
    expect((await client.listAbsenceRequests('archive', { includeStatus: true })).requests[0]!.statusError).toMatch(/no status/i);
  });

  it('reads at most 25, and says so', async () => {
    let reads = 0;
    const { client } = setup({ archive: many(30), detail: () => (reads++, undefined) });
    const res = await client.listAbsenceRequests('archive', { includeStatus: true });
    expect(res.requests).toHaveLength(30);
    expect(reads).toBe(25);
    expect(res.statusesRead).toEqual({ shown: 25, total: 30 });
  });
});

describe('picking a request by name and effective date', () => {
  const two = () => [
    absenceInboxItem('Avery Stone', '11', 'Review', '2026-12-09T08:00:00.000Z'),
    absenceInboxItem('Avery Stone', '15', 'Review', '2026-12-28'),
  ];

  it.each([['2026-12-09', '780$11'], ['2026-12-28', '780$15']])('%s picks %s', async (effective, id) => {
    const { client } = setup({ inbox: [], archive: two() });
    expect((await client.getAbsenceRequest('Avery', { effective })).uri).toContain(id);
  });

  it('still refuses two on the same date', async () => {
    const { client } = setup({ inbox: [absenceInboxItem('Avery Stone', '11', 'Review', '2026-12-09'), absenceInboxItem('Avery Reed', '12', 'Review', '2026-12-09')] });
    await expect(client.getAbsenceRequest('Avery', { effective: '2026-12-09' })).rejects.toThrow(/more than one/);
  });

  it('never falls back to a request on another date, even by uri', async () => {
    const { client } = setup({ inbox: two() });
    for (const which of ['Avery', REVIEW_URI]) {
      await expect(client.getAbsenceRequest(which, { effective: '2026-01-01' })).rejects.toThrow(/No absence request.*effective 2026-01-01/s);
    }
  });

  it('finds a handled request behind an open one on another date', async () => {
    const [handled, open] = two();
    const { client } = setup({ inbox: [open!], archive: [handled!], status: 'Approved' });
    expect(await client.getAbsenceRequest('Avery', { effective: '2026-12-09' })).toMatchObject({ awaitingYou: false, status: 'Approved' });
  });

  it('plans a review of the one picked, and only that one', async () => {
    const { client, w } = setup({ inbox: two() });
    await expect(client.planAbsenceReview('Avery', 'approve')).rejects.toThrow(/more than one/);
    expect((await client.planAbsenceReview('Avery', 'approve', undefined, '2026-12-28')).item.uri).toContain('780$15');
    expect(w.posts).toEqual([]);
  });
});

describe('getAbsenceRequest', () => {
  it.each(['Avery', 'avery stone', REVIEW_URI, DETAILS_URI, '/acme/d/inst/780$11/rel-task/2997$697.htmld', 'https://wd5.myworkday.com/acme/d/inst/780%2411/rel-task/2997%24697.htmld'])(
    'finds it by %s',
    async (which) => {
      const { client, w } = setup();
      const r = await client.getAbsenceRequest(which);
      expect(r).toMatchObject({ employee: 'Avery Stone', awaitingYou: true, status: 'Awaiting Action', total: '12 Hours' });
      expect(r.dates).toHaveLength(2);
      expect(r.processHistory).toHaveLength(2);
      expect(r.actions.map((a) => a.label)).toEqual(['Approve', 'Deny', 'Send Back']);
      expect(r).not.toHaveProperty('controls');
      expect(JSON.stringify(r)).not.toMatch(/e5s1|SECRET-TOKEN/);
      expect(w.posts).toEqual([]);
    }
  );

  it('returns the raw controls when asked', async () => {
    const { client } = setup();
    expect(JSON.stringify((await client.getAbsenceRequest('Avery', { includeControls: true })).controls)).toContain('bpfPopupButton');
  });

  it('refuses an ambiguous name, naming each candidate and its uri', async () => {
    const { client } = setup({ inbox: [absenceInboxItem('Avery Stone', '11'), absenceInboxItem('Avery Stone', '15')] });
    const err = await client.getAbsenceRequest('Avery Stone').catch((e: Error) => e);
    expect((err as Error).message).toMatch(/more than one.*780\$11.*780\$15/s);
  });

  it('reads a handled request from the archive, with its status and no actions', async () => {
    const { client } = setup({ inbox: [], archive: [absenceInboxItem('Avery Stone', '11')], status: 'Approved' });
    expect(await client.getAbsenceRequest('Avery')).toMatchObject({ awaitingYou: false, status: 'Approved', actions: [] });
  });

  it('tells ambiguous candidates apart by effective date', async () => {
    const { client } = setup({
      inbox: [],
      archive: [
        absenceInboxItem('Avery Stone', '11', 'Review', '2026-12-09T08:00:00.000Z'),
        absenceInboxItem('Avery Stone', '15', 'Review', '2026-12-28T08:00:00.000Z'),
      ],
    });
    await expect(client.getAbsenceRequest('Avery')).rejects.toThrow(
      /more than one.*effective 2026-12-09 \(.*780\$11.*effective 2026-12-28 \(.*780\$15/s
    );
  });

  it.each<[string, string, Steps]>([
    ['approved', 'Approved', decidedSteps('Approved')],
    ['denied', 'Denied', decidedSteps('Denied')],
    ['sent back', 'Sent Back', decidedSteps('Sent Back')],
    ['still awaiting someone', 'Awaiting Action', decidedSteps('Awaiting Action')],
    ['awaiting before a later completed step', 'Awaiting Action', [['Approval by Manager', 'Awaiting Action'], ['Notify', 'Step Completed']]],
    ['all Not Required', 'Not Required', [['Approval by Manager', 'Not Required'], ['Notify', 'Not Required']]],
  ])('reports the status that decided a request: %s', async (_n, status, steps) => {
    const { client } = setup({ inbox: [], archive: [absenceInboxItem('Avery Stone', '11', 'Review', '2026-12-28')], steps });
    expect(await client.getAbsenceRequest('Avery')).toMatchObject({ awaitingYou: false, status, effective: '2026-12-28' });
  });

  it('refuses a path that is not an absence page', async () => {
    const { client } = setup();
    await expect(client.getAbsenceRequest('/acme/inst/1$1/rel-task/2997$274.htmld')).rejects.toThrow(/No absence request/);
  });
});

describe('planAbsenceReview', () => {
  it('previews employee, dates, type, total and action, and sends nothing', async () => {
    const { client, w } = setup();
    const plan = await client.planAbsenceReview('Avery', 'approve');
    expect(plan.preview).toMatchObject({ employee: 'Avery Stone', action: 'approve', total: '12 Hours' });
    expect(plan.preview.dates[0]).toEqual({ date: '12/28/2026', type: 'Vacation', amount: 8, unit: 'Hours' });
    expect(w.posts).toEqual([]);
  });

  const refuses = async (over: Partial<World>, action: 'approve' | 'deny' | 'send_back', comment: string | undefined, re: RegExp) => {
    const { client, w } = setup(over);
    await expect(client.planAbsenceReview('Avery Stone', action, comment)).rejects.toThrow(re);
    expect(w.posts).toEqual([]);
  };

  it.each(['deny', 'send_back'] as const)('%s needs a comment', (a) => refuses({}, a, '  ', /needs a comment/));
  it('refuses Send Back while it is a popup', () => refuses({}, 'send_back', 'Wrong week', /Send Back.*popup/is));
  it('refuses when the page has no buttons', () => refuses({ review: { buttons: null } }, 'approve', undefined, /does not offer Approve/));
  it('refuses a comment the page has no field for', () => refuses({ review: { comment: null } }, 'approve', 'Enjoy', /comment field/));
  it('refuses when Workday wants a comment and none is given', () =>
    refuses({ review: { comment: { ...COMMENT, required: true } } }, 'approve', undefined, /requires a comment/));
  it('refuses when no dates can be read', () => refuses({ review: { rows: [] } }, 'approve', undefined, /dates/));
  it('refuses a partial list of dates', () => refuses({ review: { gridExtra: { deepRowCount: 30 } } }, 'approve', undefined, /2 of 30/));
  it('refuses, with the current status, a request that was already approved', () =>
    refuses({ inbox: [], archive: [absenceInboxItem('Avery Stone', '11')], status: 'Approved' }, 'approve', undefined, /no longer awaits you.*Approved/s));
  it('names the decision, not a later Not Required step, when refusing a handled request', () =>
    refuses({ inbox: [], archive: [absenceInboxItem('Avery Stone', '11')], steps: decidedSteps('Approved') }, 'approve', undefined, /no longer awaits you.*Approved/s));
  it('refuses, with the current status, when the inbox is behind the process', () =>
    refuses({ status: 'Canceled' }, 'approve', undefined, /no longer awaits you.*Canceled/s));
  it('refuses when the step status cannot be read', () => refuses({ noHistory: true }, 'approve', undefined, /status could not be read/));
});

describe('applyAbsenceReview', () => {
  it('presses the page\'s own Approve, then re-reads the step', async () => {
    const { client, w } = setup();
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(w.posts.map(step)).toEqual([
      { _flowExecutionKey: 'e5s1', _eventId_add: '65', '65': '934$901', '934$901_DID': 'Approve', '934$901_IID': '934$901' },
      { _flowExecutionKey: 'e5s1', _eventId_submit: '60' },
    ]);
    expect(res).toMatchObject({ employee: 'Avery Stone', action: 'approve', stepStatus: 'Approved', awaitingYou: false, verified: true });
  });

  it('verifies by the pressed step when Not Required steps follow it', async () => {
    const { client, w } = setup({ steps: decidedSteps('Awaiting Action') });
    const plan = await client.planAbsenceReview('Avery', 'approve');
    w.onPost = (p) => {
      if (p.has('_eventId_submit')) w.steps = decidedSteps('Approved');
      return undefined;
    };
    expect(await client.applyAbsenceReview(plan)).toMatchObject({ stepStatus: 'Approved', awaitingYou: false, verified: true });
  });

  it('writes the comment before pressing Deny', async () => {
    const { client, w } = setup({ becomes: 'Denied' });
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'deny', 'Release week'));
    expect(w.posts.map(step)[0]).toEqual({ _flowExecutionKey: 'e5s1', '_eventId_validate': '71/wd:Comment', '71/wd:Comment': 'Release week' });
    expect(w.posts.map(step)[1]).toMatchObject({ '65': '934$902', '934$902_DID': 'Deny' });
    expect(w.posts).toHaveLength(3);
    expect(res.verified).toBe(true);
  });

  it('writes a rich-text comment as HTML', async () => {
    const { client, w } = setup({ review: { comment: { ...COMMENT, widget: 'richTextAreaInput' } } });
    await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve', 'Enjoy'));
    expect(w.posts[0]!.get('71/wd:Comment')).toBe('<p>Enjoy</p>');
  });

  it('sends nothing if the request changed after the preview', async () => {
    const { client, w } = setup();
    const plan = await client.planAbsenceReview('Avery', 'approve');
    w.review = { rows: [['12/30/2026', 'Wednesday', 'Vacation', '8', 'Hours']] };
    await expect(client.applyAbsenceReview(plan)).rejects.toThrow(/changed since the preview/);
    expect(w.posts).toEqual([]);
  });

  it('sends nothing if it stopped awaiting you after the preview', async () => {
    const { client, w } = setup();
    const plan = await client.planAbsenceReview('Avery', 'approve');
    w.inbox = [];
    w.status = 'Canceled';
    await expect(client.applyAbsenceReview(plan)).rejects.toThrow(/no longer awaits you.*Canceled/s);
    expect(w.posts).toEqual([]);
  });

  it.each([
    ['another page', { widget: 'root', body: { widget: 'vbox', children: [] } }],
    ['a change summary with an error', { widget: 'changeSummary', unassociatedErrorNodes: [{ message: 'Not allowed', type: 'ERROR' }] }],
  ])('stops before the commit when a step answers with %s', async (_n, answer) => {
    const { client, w } = setup({ onPost: () => answer });
    const plan = await client.planAbsenceReview('Avery', 'approve');
    await expect(client.applyAbsenceReview(plan)).rejects.toThrow(/nothing was submitted/i);
    expect(w.posts.some((p) => p.has('_eventId_submit'))).toBe(false);
  });

  it('reports a form that came back as NOT done', async () => {
    const { client } = setup({ onPost: (p) => (p.has('_eventId_submit') ? reviewPage() : undefined) });
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(res).toMatchObject({ verified: false, awaitingYou: true, stepStatus: 'Awaiting Action' });
    expect(res.verification).toMatch(/still awaits you/i);
  });

  it('does not call it verified when the step reads as another outcome', async () => {
    const { client } = setup({ becomes: 'Denied' });
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(res).toMatchObject({ verified: false, stepStatus: 'Denied' });
  });

  it('does not call it verified when it left the inbox but the step still waits', async () => {
    const { client } = setup({ becomes: 'Awaiting Action' });
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(res).toMatchObject({ verified: false, awaitingYou: false, stepStatus: 'Awaiting Action' });
  });

  it('warns against a retry when the re-read fails after the commit', async () => {
    const { client } = setup({ inboxDownAfterCommit: true });
    const res = await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(res.verified).toBe(false);
    expect(res.verification).toMatch(/may have gone through.*do not repeat/is);
  });

  it('uses whatever value the page gives the button', async () => {
    const { client, w } = setup({ review: { buttons: [{ ...BUTTONS[0], valueIid: '12$34' }] } });
    await client.applyAbsenceReview(await client.planAbsenceReview('Avery', 'approve'));
    expect(w.posts[0]!.get('65')).toBe('12$34');
  });
});
