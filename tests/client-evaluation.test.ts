import { describe, it, expect } from 'vitest';
import { WorkdayClient } from '../src/client.js';
import type { FetchInit, FetchResult, WorkdayTransport, BridgeStatus, BridgeProbeResult } from '../src/transport.js';
import {
  landingPage,
  wizardPage,
  summarySection,
  overallSection,
  plainSection,
  bpfPage,
  evaluationInboxItem,
  SECTION_URI,
  BPF_URI,
  START_URI,
} from './evaluation-fixtures.js';

// Saving a manager evaluation, as captured live 2026-12-01 from the web app:
//   pick a descriptor → _eventId_add=<fieldId>, <fieldId>=<optionIid>, <iid>_DID, <iid>_IID → changeSummary
//   Save            → _eventId_autosave=<pageId>, change-summary=<…Employee_Review_Save_for_Later…><V>1</V>
//                     → the section page again, Save for Later checked
// Submit is the business-process bar (as on a request): add Submit, then _eventId_submit.

type Section = 'Goals' | 'TU Beliefs' | 'Overall Performance';
const FIELD: Record<string, Section> = { '1248': 'Goals', '484': 'TU Beliefs', '313': 'Overall Performance' };
const PAGE: Record<string, Section> = { '1300': 'Goals', '535': 'TU Beliefs', '334': 'Overall Performance' };

const INBOX = '/acme/internalapi/internalapi/inbox/v2/acme/inboxItems?category=Actions&offset=0&limit=100';
const ITEM = '/acme/inst/1007$9/rel-task/2997$274.htmld';
const FLOW = '/acme/flowController.htmld';

interface World {
  saved: Partial<Record<Section, string>>;
  inbox: Array<{ employee: string; iid: string }>;
  posts: URLSearchParams[];
  gets: string[];
  /** Make a step misbehave. */
  rejectAdd?: boolean;
  ignoreSave?: boolean;
  submitError?: boolean;
}

function world(saved: World['saved'] = {}): World {
  return {
    saved,
    inbox: [
      { employee: 'Pat Doe', iid: '1007$9' },
      { employee: 'Sam Roe', iid: '1007$10' },
    ],
    posts: [],
    gets: [],
  };
}

function sectionPage(w: World, s: Section, savedFlag = false) {
  if (s === 'Overall Performance') return overallSection({ manager: w.saved[s], saved: savedFlag, employeeComment: '<p>I shipped.</p>' });
  return summarySection(s, { manager: w.saved[s], saved: savedFlag, employeeComment: '<p>Self review.</p>' });
}

class FakeWorkday implements WorkdayTransport {
  private pending: Partial<Record<Section, string>> = {};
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
    const ok = (body: unknown): FetchResult => ({ status: 200, body: JSON.stringify(body), url: `https://wd5.myworkday.com${init.path}` });
    const w = this.w;
    if (init.method === 'GET') w.gets.push(init.path);
    if (init.path === '/acme/boot-config') return ok({ appRoot: JSON.stringify({ sessionSecureToken: 'INBOX-TOKEN' }) });
    if (init.path === INBOX) return ok({ total: w.inbox.length, data: w.inbox.map((i) => evaluationInboxItem(i.employee, i.iid)) });
    if (init.path === ITEM) return ok(landingPage('Pat Doe'));
    if (init.path === '/acme/inst/1007$10/rel-task/2997$274.htmld') return ok(landingPage('Sam Roe'));
    if (init.path === START_URI) return ok(wizardPage('Pat Doe'));
    if (init.path === SECTION_URI.feedback) return ok(plainSection('Review Feedback'));
    if (init.path === SECTION_URI.dev) return ok(plainSection('Development Plan'));
    if (init.path === SECTION_URI.goals) return ok(sectionPage(w, 'Goals'));
    if (init.path === SECTION_URI.beliefs) return ok(sectionPage(w, 'TU Beliefs'));
    if (init.path === SECTION_URI.overall) return ok(sectionPage(w, 'Overall Performance'));
    if (init.path === BPF_URI) return ok(bpfPage());
    if (init.method === 'POST' && init.path === FLOW) {
      const p = new URLSearchParams(String(init.body));
      w.posts.push(p);
      const add = p.get('_eventId_add');
      if (add && FIELD[add]) {
        if (w.rejectAdd) return ok({ widget: 'root', body: { widget: 'vbox', children: [] }, errors: ['Rating is invalid'] });
        const iid = p.get(add)!;
        this.pending[FIELD[add]] = p.get(`${iid}_DID`)!;
        return ok({ widget: 'changeSummary', changes: [{ widget: 'update', nodeId: add }] });
      }
      const autosave = p.get('_eventId_autosave');
      if (autosave && PAGE[autosave]) {
        const s = PAGE[autosave];
        if (!w.ignoreSave && this.pending[s] !== undefined) w.saved[s] = this.pending[s];
        delete this.pending[s];
        return ok(sectionPage(w, s, !w.ignoreSave));
      }
      if (add === '837') return ok({ widget: 'changeSummary', changes: [] });
      if (p.get('_eventId_submit') === '849') {
        if (w.submitError) return ok(bpfPage());
        w.inbox = w.inbox.filter((i) => i.employee !== 'Pat Doe');
        return ok({ widget: 'root', title: { widget: 'titleStaticText', text: 'Up Next' }, body: { widget: 'vbox', children: [] } });
      }
      return ok({ widget: 'root', body: {} });
    }
    return { status: 404, body: 'not found', url: `https://wd5.myworkday.com${init.path}` };
  }
}

function setup(saved: World['saved'] = {}) {
  const w = world(saved);
  const client = new WorkdayClient({ transport: new FakeWorkday(w), tenant: 'acme', host: 'wd5.myworkday.com' });
  // Flow POSTs need the envelope token; hand it over as a prior read would.
  (client as unknown as { sessionSecureToken: string }).sessionSecureToken = 'SECRET-TOKEN';
  return { w, client };
}

describe('listManagerEvaluations', () => {
  it('lists the "Complete Manager Evaluation" tasks in your inbox, by employee', async () => {
    const { client } = setup();
    const list = await client.listManagerEvaluations();
    expect(list.map((e) => e.employee)).toEqual(['Pat Doe', 'Sam Roe']);
    expect(list[0]).toMatchObject({ uri: ITEM, due: '2026-12-31' });
  });
});

describe('getManagerEvaluation', () => {
  it('opens an evaluation by employee name and returns every rated section', async () => {
    const { client } = setup({ 'Overall Performance': 'Leading' });
    const e = await client.getManagerEvaluation('Pat');
    expect(e.employee).toBe('Pat Doe');
    expect(e.reviewPeriod).toBe('06/01/2026 - 12/31/2026');
    expect(e.descriptors).toEqual({ Goals: null, 'TU Beliefs': null, 'Overall Performance': 'Leading' });
    const goals = e.sections.find((s) => s.section === 'Goals')!;
    expect(goals).toMatchObject({
      descriptor: null,
      options: ['Leading', 'Performing', 'Inconsistently Performing', 'New to TU'],
      required: true,
      employeeComment: 'Self review.',
    });
    expect(e.sections.find((s) => s.section === 'Overall Performance')?.instructions).toContain('December 4');
    expect(e.sections.map((s) => s.section)).not.toContain('Review Feedback');
  });

  it('accepts the inbox uri or the detailsUri', async () => {
    const { client } = setup();
    expect((await client.getManagerEvaluation(ITEM)).employee).toBe('Pat Doe');
    expect((await client.getManagerEvaluation('/acme/d/inst/795$9/rel-task/2997$3463.htmld')).employee).toBe('Pat Doe');
  });

  it('refuses anything that is not one of your open manager evaluations', async () => {
    const { client } = setup();
    await expect(client.getManagerEvaluation('Nobody')).rejects.toThrow(/Pat Doe.*Sam Roe/);
    await expect(client.getManagerEvaluation('/acme/inst/1$1/rel-task/2997$274.htmld')).rejects.toThrow(/No open manager evaluation/);
  });

  it('never returns the session token or a flow key', async () => {
    const { client } = setup();
    const out = JSON.stringify(await client.getManagerEvaluation('Pat'));
    expect(out).not.toContain('SECRET');
    expect(out).not.toContain('e7s1');
  });
});

describe('planManagerEvaluationUpdate', () => {
  it('previews only the descriptors that change, from → to, and sends nothing', async () => {
    const { w, client } = setup({ 'Overall Performance': 'Leading' });
    const plan = await client.planManagerEvaluationUpdate(
      'Pat Doe',
      { goals: 'performing', 'TU Beliefs': 'Performing', 'Overall Performance': 'Leading' },
      'save'
    );
    expect(plan.preview).toEqual({
      employee: 'Pat Doe',
      action: 'save',
      changes: [
        { section: 'Goals', from: null, to: 'Performing' },
        { section: 'TU Beliefs', from: null, to: 'Performing' },
      ],
      unchanged: ['Overall Performance'],
    });
    expect(w.posts).toHaveLength(0);
  });

  it('accepts only a descriptor the form lists, naming the options', async () => {
    const { client } = setup();
    await expect(client.planManagerEvaluationUpdate('Pat', { Goals: 'Exceeds' }, 'save')).rejects.toThrow(
      /Leading \| Performing \| Inconsistently Performing \| New to TU/
    );
    await expect(client.planManagerEvaluationUpdate('Pat', { Goals: 'Perform' }, 'save')).rejects.toThrow(/Perform/);
  });

  it('rejects an unknown section', async () => {
    const { client } = setup();
    await expect(client.planManagerEvaluationUpdate('Pat', { Values: 'Leading' }, 'save')).rejects.toThrow(/Goals/);
  });

  it('refuses a save that changes nothing', async () => {
    const { client } = setup({ Goals: 'Leading' });
    await expect(client.planManagerEvaluationUpdate('Pat', { Goals: 'Leading' }, 'save')).rejects.toThrow(/Nothing to save/);
  });

  it('refuses a submit with a required descriptor still empty', async () => {
    const { client } = setup({ Goals: 'Leading' });
    await expect(client.planManagerEvaluationUpdate('Pat', { 'TU Beliefs': 'Leading' }, 'submit')).rejects.toThrow(
      /Overall Performance/
    );
  });

  it('binds the revision to the saved descriptors', async () => {
    const a = await setup({ Goals: 'Leading' }).client.planManagerEvaluationUpdate('Pat', { Goals: 'Performing' }, 'save');
    const b = await setup({ Goals: 'Leading', 'TU Beliefs': 'Leading' }).client.planManagerEvaluationUpdate(
      'Pat',
      { Goals: 'Performing' },
      'save'
    );
    expect(a.revision).not.toBe(b.revision);
  });
});

describe('applyManagerEvaluationUpdate — save', () => {
  it('posts each change and its Save exactly as the web app does, then verifies by re-reading', async () => {
    const { w, client } = setup({ 'Overall Performance': 'Leading' });
    const plan = await client.planManagerEvaluationUpdate('Pat', { Goals: 'Performing', 'Overall Performance': 'Performing' }, 'save');
    const res = await client.applyManagerEvaluationUpdate(plan);

    const steps = w.posts.map((p) => Object.fromEntries([...p].filter(([k]) => !/sessionSecureToken|clientRequestID/.test(k))));
    expect(steps).toEqual([
      { _flowExecutionKey: 'e7s1', _eventId_add: '1248', '1248': '672$80', '672$80_DID': 'Performing', '672$80_IID': '672$80' },
      {
        _flowExecutionKey: 'e7s1',
        _eventId_autosave: '1300',
        'change-summary':
          '<wml:Change_Summary xmlns:wml="http://www.workday.com/ns/model/1.0" xmlns:wd="urn:com.workday/bsvc" ' +
          'xmlns:nyw="urn:com.netyourwork/aod"><wd:Employee_Review_Save_for_Later ' +
          'Ref="1299/wd:Employee_Review_Save_for_Later" Replaced=""><V>1</V></wd:Employee_Review_Save_for_Later>' +
          '</wml:Change_Summary>',
      },
      { _flowExecutionKey: 'e7s1', _eventId_add: '313', '313': '672$80', '672$80_DID': 'Performing', '672$80_IID': '672$80' },
      expect.objectContaining({ _eventId_autosave: '334' }),
    ]);
    // Never the business-process bar on a save.
    expect(w.posts.some((p) => p.get('_eventId_submit') || p.get('_eventId_add') === '837')).toBe(false);
    expect(w.saved).toEqual({ Goals: 'Performing', 'Overall Performance': 'Performing' });
    expect(res).toMatchObject({
      employee: 'Pat Doe',
      action: 'save',
      verified: true,
      descriptors: { Goals: 'Performing', 'TU Beliefs': null, 'Overall Performance': 'Performing' },
      status: 'open',
    });
    expect(res.verification).toMatch(/still in your inbox/i);
  });

  it('stops before the Save when Workday does not acknowledge the change, saving nothing', async () => {
    const { w, client } = setup();
    const plan = await client.planManagerEvaluationUpdate('Pat', { Goals: 'Performing' }, 'save');
    w.rejectAdd = true;
    await expect(client.applyManagerEvaluationUpdate(plan)).rejects.toThrow(/did not accept.*Goals.*Nothing was saved/s);
    expect(w.posts.some((p) => p.get('_eventId_autosave'))).toBe(false);
  });

  it('names the sections already saved when a later Save fails', async () => {
    const { w, client } = setup();
    const plan = await client.planManagerEvaluationUpdate('Pat', { Goals: 'Performing', 'TU Beliefs': 'Leading' }, 'save');
    const save = (client as unknown as { postForm: (p: string, b: Record<string, string>) => Promise<unknown> }).postForm.bind(client);
    let n = 0;
    (client as unknown as { postForm: unknown }).postForm = async (p: string, b: Record<string, string>) => {
      if (b._eventId_autosave && ++n === 2) w.ignoreSave = true;
      return save(p, b);
    };
    await expect(client.applyManagerEvaluationUpdate(plan)).rejects.toThrow(/TU Beliefs.*Already saved: Goals/s);
  });

  it('refuses to write when the evaluation changed since the preview', async () => {
    const { w, client } = setup();
    const plan = await client.planManagerEvaluationUpdate('Pat', { Goals: 'Performing' }, 'save');
    w.saved.Goals = 'Leading';
    await expect(client.applyManagerEvaluationUpdate(plan)).rejects.toThrow(/changed since the preview/);
    expect(w.posts).toHaveLength(0);
  });
});

describe('applyManagerEvaluationUpdate — submit', () => {
  it('saves the changes, then presses the business-process Submit, and verifies the task left the inbox', async () => {
    const { w, client } = setup({ Goals: 'Leading', 'TU Beliefs': 'Leading' });
    const plan = await client.planManagerEvaluationUpdate('Pat', { 'Overall Performance': 'Leading' }, 'submit');
    const res = await client.applyManagerEvaluationUpdate(plan);
    const tail = w.posts.slice(-2).map((p) => Object.fromEntries([...p].filter(([k]) => !/sessionSecureToken|clientRequestID/.test(k))));
    expect(tail).toEqual([
      { _flowExecutionKey: 'e9s1', _eventId_add: '837', '837': '934$20', '934$20_DID': 'Submit', '934$20_IID': '934$20' },
      { _flowExecutionKey: 'e9s1', _eventId_submit: '849' },
    ]);
    expect(res).toMatchObject({ action: 'submit', verified: true, status: 'submitted' });
  });

  it('reports a Submit Workday sent back, after the saves', async () => {
    const { w, client } = setup({ Goals: 'Leading', 'TU Beliefs': 'Leading' });
    const plan = await client.planManagerEvaluationUpdate('Pat', { 'Overall Performance': 'Leading' }, 'submit');
    w.submitError = true;
    await expect(client.applyManagerEvaluationUpdate(plan)).rejects.toThrow(/NOT submitted.*Overall Performance/s);
  });
});
