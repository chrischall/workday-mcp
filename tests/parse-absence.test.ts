import { describe, expect, it } from 'vitest';
import { parseTask } from '../src/parse.js';
import { absenceEmployee, parseAbsenceActions, parseAbsenceDetails } from '../src/parse-absence.js';
import { BUTTONS, COMMENT, DETAIL_COLUMNS, detailsPage, grid, LIVE_BUTTONS, reviewPage } from './absence-fixtures.js';

describe('parseAbsenceDetails', () => {
  it('types each date, totals by unit, and keeps balance and previous requests', () => {
    const d = parseAbsenceDetails(reviewPage());
    expect(d.dates).toEqual([
      { date: '12/28/2026', type: 'Vacation', amount: 8, unit: 'Hours' },
      { date: '12/29/2026', type: 'Vacation', amount: 4, unit: 'Hours' },
    ]);
    expect(d.total).toBe('12 Hours');
    expect(d.balances).toEqual([{ label: 'Balance as of 12/29/2026', value: '40 Hours' }]);
    expect(d.previousRequests).toEqual([
      { Date: '11/27/2026', Type: 'Vacation', Requested: '8', 'Unit of Time': 'Hours', Status: 'Approved' },
    ]);
    expect(d.unparsedRows).toBeUndefined();
    expect(d.incomplete).toBeUndefined();
  });

  it('never adds hours to days, and leaves a total row out of the dates', () => {
    const d = parseAbsenceDetails(
      (reviewPage({ rows: [['12/28/2026', 'Mon', 'Vacation', '8', 'Hours'], ['12/29/2026', 'Tue', 'Floating Holiday', '1', 'Days'], ['', '', 'Total', '9', '']] }))
    );
    expect(d.dates).toHaveLength(2);
    expect(d.total).toBe('8 Hours + 1 Days');
  });

  it('reads an amount that carries its own unit', () => {
    const page = { widget: 'root', body: { widget: 'vbox', children: [grid('Request Details', ['Date', 'Type', 'Requested'], [['12/28/2026', 'Sick', '7.5 Hours']])] } };
    expect(parseAbsenceDetails(page).dates).toEqual([{ date: '12/28/2026', type: 'Sick', amount: 7.5, unit: 'Hours' }]);
  });

  it('reads an amount Workday sends as a number', () => {
    const page = reviewPage() as any;
    page.body.children[1].rows[0].cellsMap['9.3'] = { widget: 'number', value: 8 };
    expect(parseAbsenceDetails(page).total).toBe('12 Hours');
  });

  it('gives no total, and returns the rows as Workday sent them, when an amount cannot be read', () => {
    const d = parseAbsenceDetails(reviewPage({ rows: [['12/28/2026', 'Monday', 'Vacation', 'all day', 'Hours']] }));
    expect(d.total).toBeUndefined();
    expect(d.unparsedRows).toEqual([{ Date: '12/28/2026', 'Day of the Week': 'Monday', Type: 'Vacation', Requested: 'all day', 'Unit of Time': 'Hours' }]);
  });

  it('says when Workday sent only some of the dates', () => {
    const d = parseAbsenceDetails(reviewPage({ gridExtra: { deepRowCount: 30 } }));
    expect(d.incomplete).toEqual({ shown: 2, total: 30 });
    expect(d.total).toBeUndefined();
  });

  it('reads the process history and the step still waiting', () => {
    const d = parseAbsenceDetails(detailsPage());
    expect(d.processHistory).toHaveLength(2);
    expect(d.processHistory[1]).toEqual({
      process: 'Absence Request',
      step: 'Approval by Manager',
      status: 'Awaiting Action',
      person: 'Morgan Lane (Manager)',
    });
  });

  it('leaves out the empty comment and person Workday sends for a step', () => {
    const page = {
      widget: 'root',
      body: grid('Process History', ['Process', 'Step', 'Status', 'Person', 'Comment'], [
        ['Absence Request', 'Approval by Partner', 'Not Required', '0', '&#xa;'],
        ['Absence Request', 'Approval by Manager', 'Awaiting Action', 'Morgan Lane', 'Enjoy&#xa;it'],
      ]),
    };
    expect(parseAbsenceDetails(page).processHistory).toEqual([
      { process: 'Absence Request', step: 'Approval by Partner', status: 'Not Required' },
      { process: 'Absence Request', step: 'Approval by Manager', status: 'Awaiting Action', person: 'Morgan Lane', comment: 'Enjoy\nit' },
    ]);
  });

  it('takes an unlabelled grid for the request only when it is the only candidate', () => {
    const g = () => grid('', DETAIL_COLUMNS, [['12/28/2026', 'Monday', 'Vacation', '8', 'Hours']]);
    const page = (...children: unknown[]) => ({ widget: 'root', body: { widget: 'vbox', children } });
    expect(parseAbsenceDetails(page(g())).dates).toHaveLength(1);
    expect(parseAbsenceDetails(page(g(), g())).dates).toEqual([]);
  });
});

describe('parseAbsenceActions', () => {
  it('keeps the buttons parseTask drops, with the handles a press needs', () => {
    expect(parseTask(reviewPage()).relatedTasks).toEqual([]);
    const f = parseAbsenceActions(reviewPage());
    expect(f.actions).toEqual([
      { label: 'Approve', action: 'approve', widget: 'bpfButton', supported: true },
      { label: 'Deny', action: 'deny', widget: 'bpfButton', supported: true },
      expect.objectContaining({ label: 'Send Back', action: 'send_back', widget: 'bpfPopupButton', supported: false }),
    ]);
    expect(f.actions[2]!.why).toMatch(/popup/i);
    expect(f.press.approve).toEqual({ flowKey: 'e5s1', pageId: '60', barId: '65', label: 'Approve', valueIid: '934$901' });
    expect(f.press.send_back).toBeUndefined();
    expect(f.comment).toEqual({ id: '71/wd:Comment', rich: false, required: false });
  });

  it('presses Approve on the live page, whose other decisions are popups with bars and boxes of their own', () => {
    const f = parseAbsenceActions(reviewPage({ buttons: LIVE_BUTTONS }));
    expect(f.actions.map((a) => [a.label, a.supported])).toEqual([
      ['Approve', true],
      ['Send Back', false],
      ['Deny', false],
    ]);
    expect(f.press).toEqual({ approve: { flowKey: 'e5s1', pageId: '60', barId: '65', label: 'Approve', valueIid: '934$901' } });
    // Deny's own box is also a "Comment_Text"; it must not hide, or stand in for, the page's.
    expect(f.comment).toEqual({ id: '71/wd:Comment', rich: false, required: false });
    expect(parseAbsenceActions(reviewPage({ buttons: LIVE_BUTTONS, comment: null })).comment).toBeUndefined();
    // The popups stay visible to a capture.
    expect(JSON.stringify(f.controls)).toContain('73/wd:Comment_Text');
  });

  it('offers nothing on a page without buttons', () => {
    const f = parseAbsenceActions(reviewPage({ buttons: null }));
    expect(f.actions).toEqual([]);
    expect(f.press).toEqual({});
  });

  it.each([
    ['no value', { widget: 'bpfButton', label: 'Approve' }],
    ['disabled', { widget: 'bpfButton', label: 'Approve', valueIid: '934$901', enabled: false }],
    ['hidden', { widget: 'bpfButton', label: 'Approve', valueIid: '934$901', hideAdvice: 'ALWAYS' }],
    ['another widget', { widget: 'commandButton', label: 'Approve', uri: '/acme/button/c1/2', httpMethod: 'POST' }],
  ])('cannot press Approve: %s', (_n, button) => {
    expect(parseAbsenceActions(reviewPage({ buttons: [button] })).press).toEqual({});
  });

  it('only an exact label is an action', () => {
    const f = parseAbsenceActions(reviewPage({ buttons: [{ widget: 'bpfButton', label: 'Approve All', valueIid: '934$9' }] }));
    expect(f.actions).toEqual([expect.objectContaining({ label: 'Approve All', supported: false })]);
    expect(f.actions[0]).not.toHaveProperty('action');
    expect(f.press).toEqual({});
  });

  it('refuses to choose between two Approve buttons, or two button bars', () => {
    expect(parseAbsenceActions(reviewPage({ buttons: [BUTTONS[0]!, { ...BUTTONS[0], valueIid: '934$77' }] })).press).toEqual({});
    const second = { widget: 'bpfButtonBar', id: '66', bpfButtons: [BUTTONS[1]] };
    expect(parseAbsenceActions(reviewPage({ extra: [second] })).press).toEqual({});
  });

  it('never takes a comment field from inside a grid, or one of several', () => {
    const inGrid = { widget: 'editGrid', rows: [COMMENT] };
    expect(parseAbsenceActions(reviewPage({ comment: inGrid })).comment).toBeUndefined();
    expect(parseAbsenceActions(reviewPage({ extra: [{ ...COMMENT, id: '72/wd:Comment' }] })).comment).toBeUndefined();
  });

  it('surfaces the raw control widgets, without the flow key or token', () => {
    const f = parseAbsenceActions(reviewPage({ extra: [{ widget: 'x', embeddedEdit: { uri: '/acme/inst/1$1/bpf' } }] }));
    const raw = JSON.stringify(f.controls);
    expect(raw).toContain('bpfPopupButton');
    expect(raw).toContain('71/wd:Comment');
    expect(raw).toContain('/acme/inst/1$1/bpf');
    expect(raw).not.toMatch(/e5s1|SECRET-TOKEN/);
    expect(f.controls.hasFlowKey).toBe(true);
  });
});

describe('absenceEmployee', () => {
  it.each([
    ['Absence Request: Avery Stone', 'Avery Stone'],
    ['Absence Request - Avery Stone', 'Avery Stone'],
    ['Avery Stone', 'Avery Stone'],
    ['Absence Request', 'Absence Request'],
  ])('%s → %s', (title, name) => expect(absenceEmployee(title)).toBe(name));
});
