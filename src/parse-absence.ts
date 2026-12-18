/**
 * The "Absence Request" review task — an employee's time off waiting for
 * their manager's decision. See docs/WORKDAY-API.md, "Absence requests".
 *
 * The page's tables (the requested dates, previous requests, process history)
 * are read through `parseTask`. Two things it drops are read here from the
 * page itself: loose fields beside a grid (a balance), and every
 * business-process BUTTON.
 *
 * Captured live (2026-12-18): Approve is a `bpfButton` with its own `valueIid`
 * on the page's one `bpfButtonBar`; Send Back and Deny are `bpfPopupButton`s,
 * each holding a reason box and a Submit / Cancel bar of its own. Only the
 * first shape is pressable. Anything else is listed with the reason it is
 * not, and `controls` carries the raw widgets a new capture would need.
 * UNVERIFIED: no press has been sent to an absence page.
 */
import { asString, isRecord as isObj } from '@chrischall/mcp-utils';
import { parseFormValues, parseTask, type WorkdayField } from './parse.js';
import { redactTree } from './redact.js';

type Obj = Record<string, unknown>;
type Cells = Record<string, string>;

const str = (v: unknown): string | undefined => asString(v, { trim: true });

export type AbsenceAction = 'approve' | 'deny' | 'send_back';

/** The button each action presses, matched whole. */
export const ABSENCE_ACTION_LABELS: Record<AbsenceAction, string> = {
  approve: 'Approve',
  deny: 'Deny',
  send_back: 'Send Back',
};

export interface AbsenceDate {
  date: string;
  type?: string;
  amount?: number;
  unit?: string;
}

export interface AbsenceHistoryStep {
  process?: string;
  step?: string;
  status?: string;
  completed?: string;
  due?: string;
  person?: string;
  comment?: string;
}

export interface AbsenceDetails {
  dates: AbsenceDate[];
  /** Summed per unit ("12 Hours"); absent unless every amount was read. */
  total?: string;
  /** The request's rows as Workday sent them, when some could not be typed. */
  unparsedRows?: Cells[];
  /** Workday sent only the first `shown` of the request's rows. */
  incomplete?: { shown: number; total: number };
  balances: WorkdayField[];
  previousRequests: Cells[];
  processHistory: AbsenceHistoryStep[];
}

interface Table {
  label: string;
  rows: Cells[];
  total: number;
}

function cell(cells: Cells, ...patterns: RegExp[]): string | undefined {
  for (const re of patterns) {
    const key = Object.keys(cells).find((k) => re.test(k));
    if (key && cells[key]!.trim()) return cells[key]!.trim();
  }
  return undefined;
}

const UNIT = /unit of time|^units?$/i;
const dateOf = (c: Cells): string | undefined => cell(c, /^date$/i, /\bdate\b/i);

/** The amount column: a name that can hold one, with a cell that is wholly a
 *  number (so "Requested On" or "Requested By" never reads as an amount). */
function amountOf(c: Cells): { amount: number; unit?: string } | undefined {
  for (const [key, value] of Object.entries(c)) {
    if (UNIT.test(key) && !/^-?[\d.]/.test(value.trim())) continue;
    if (!/requested|quantity|amount|^total\b|^units?$|^hours$|^days$/i.test(key)) continue;
    const m = /^(-?\d*\.?\d+)\s*([a-z]+)?$/i.exec(value.trim().replace(/,(?=\d{3})/g, ''));
    if (!m) continue;
    const unitCell = cell(c, UNIT);
    const unit = m[2] ?? (unitCell && !/^-?[\d.]/.test(unitCell) ? unitCell : /^(hours|days)$/i.test(key) ? key : undefined);
    return { amount: Number(m[1]), ...(unit ? { unit } : {}) };
  }
  return undefined;
}

function totalOf(dates: AbsenceDate[]): string | undefined {
  const sums = new Map<string, number>();
  for (const d of dates) {
    if (d.amount === undefined || !d.unit) return undefined;
    sums.set(d.unit, (sums.get(d.unit) ?? 0) + d.amount);
  }
  return [...sums].map(([unit, n]) => `${Number(n.toFixed(4))} ${unit}`).join(' + ') || undefined;
}

/** What an absence page (the review page, or its details page) shows.
 *  Pass it REDACTED: values are copied as they are. */
export function parseAbsenceDetails(root: unknown): AbsenceDetails {
  // `parseTask` reads string cells only; an amount may arrive as a number.
  const task = parseTask(
    JSON.parse(JSON.stringify(root, (k, v: unknown) => (k === 'value' && typeof v === 'number' ? String(v) : v)))
  );
  const tables: Table[] = [
    ...task.grids.map((g) => ({
      label: g.label,
      rows: g.rows.map((r) => r.cells),
      total: Math.max(g.totalRowCount ?? 0, g.rowCount ?? 0, g.rows.length),
    })),
    ...task.sections
      .filter((s) => s.rows.length)
      .map((s) => ({ label: s.name, rows: s.rows.map((r) => r.cells), total: s.rows.length })),
  ];
  const named = (re: RegExp): Table | undefined => tables.find((t) => re.test(t.label));
  const previous = named(/previous/i);
  const history = named(/process history/i);
  const unnamed = tables.filter((t) => !t.label.trim() && t.rows.some((r) => dateOf(r) && amountOf(r)));
  const request = named(/request details/i) ?? (unnamed.length === 1 ? unnamed[0] : undefined);

  const rows = request?.rows ?? [];
  // A row with no date is the grid's own total line, not a day off.
  const dates = rows.flatMap((r): AbsenceDate[] => {
    const date = dateOf(r);
    if (!date) return [];
    const type = cell(r, /^type$/i, /\btype\b/i, /^(time off|absence)$/i);
    return [{ date, ...(type ? { type } : {}), ...amountOf(r) }];
  });
  const incomplete = request && request.total > rows.length ? { shown: rows.length, total: request.total } : undefined;
  const total = incomplete ? undefined : totalOf(dates);
  const untyped = rows.length > 0 && (!dates.length || dates.some((d) => d.amount === undefined || !d.unit || !d.type));

  const balances = [
    ...parseFormValues(root)
      .filter((f) => /balance/i.test(f.label))
      .map(({ label, value }) => ({ label, value })),
    ...tables
      .filter((t) => /balance/i.test(t.label))
      .flatMap((t) => t.rows.map((r) => ({ label: t.label, value: Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(', ') }))),
  ];

  return {
    dates,
    ...(total ? { total } : {}),
    ...(untyped ? { unparsedRows: rows } : {}),
    ...(incomplete ? { incomplete } : {}),
    balances,
    previousRequests: previous?.rows ?? [],
    processHistory: (history?.rows ?? []).map((r) => {
      const out: AbsenceHistoryStep = {
        process: cell(r, /^process$/i),
        step: cell(r, /^step$/i, /\bstep\b/i),
        status: cell(r, /^status$/i, /\bstatus\b/i),
        completed: cell(r, /completed/i),
        due: cell(r, /\bdue\b/i),
        // A step nobody has to take is sent as "0" people, and no comment as an encoded newline.
        person: cell(r, /^person/i, /person/i)?.replace(/^0$/, '') || undefined,
        comment: cell(r, /comment/i)?.replace(/&#xa;/gi, '\n').trim() || undefined,
      };
      return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as AbsenceHistoryStep;
    }),
  };
}

export const isAwaiting = (s: AbsenceHistoryStep): boolean => /awaiting action/i.test(s.status ?? '');

/** "Absence Request: Avery Stone" → "Avery Stone". */
export function absenceEmployee(title: string): string {
  return title.trim().replace(/^absence request\s*[:–-]\s*/i, '').trim() || title.trim();
}

/** One button the page shows. */
export interface AbsenceOfferedAction {
  label: string;
  /** The `action` that presses it; absent for buttons this server has none for. */
  action?: AbsenceAction;
  widget: string;
  /** Whether `workday_review_absence_request` can press it. */
  supported: boolean;
  why?: string;
}

/** The handles that press one button. PER PAGE LOAD; never handed to a caller. */
export interface AbsencePress {
  flowKey: string;
  pageId: string;
  barId: string;
  label: string;
  valueIid: string;
}

export interface AbsenceControls {
  bodyId?: string;
  hasFlowKey: boolean;
  /** Raw, redacted button / comment / embedded-toolbar widgets. */
  widgets: unknown[];
}

export interface AbsenceActions {
  actions: AbsenceOfferedAction[];
  press: Partial<Record<AbsenceAction, AbsencePress>>;
  comment?: { id: string; rich: boolean; required: boolean };
  controls: AbsenceControls;
}

/** The page's decision buttons and comment field, from the RAW page. */
export function parseAbsenceActions(root: unknown): AbsenceActions {
  const body = isObj(root) && isObj(root.body) ? root.body : undefined;
  const flowKey = isObj(root) ? str(root.flowExecutionKey) : undefined;
  const pageId = str(body?.id);
  const bars: Obj[] = [];
  const buttons: Array<{ node: Obj; widget: string; label: string; usable: boolean; bar?: Obj }> = [];
  const comments: Obj[] = [];
  const widgets: Obj[] = [];

  const walk = (node: unknown, ctx: { depth: number; usable: boolean; grid: boolean; kept: boolean; popup: boolean; bar?: Obj }): void => {
    if (ctx.depth > 60) return;
    if (Array.isArray(node)) {
      for (const n of node) walk(n, { ...ctx, depth: ctx.depth + 1 });
      return;
    }
    if (!isObj(node)) return;
    const widget = str(node.widget) ?? '';
    const usable = ctx.usable && node.hideAdvice !== 'ALWAYS' && node.enabled !== false;
    const grid = ctx.grid || /grid/i.test(widget);
    const isBar = widget === 'bpfButtonBar';
    const isComment =
      (widget === 'textAreaInput' || widget === 'richTextAreaInput') &&
      !grid &&
      [node.label, node.propertyName, node.id].some((v) => /comment/i.test(str(v) ?? ''));
    // What a popup holds is its own form, not the page's: its bar, buttons and
    // reason box neither answer for the page's nor make them ambiguous.
    if (isBar && !ctx.popup) bars.push(node);
    if (isComment && !ctx.popup && usable && str(node.id)) comments.push(node);
    const label = str(node.label);
    if (/button$/i.test(widget) && label && !ctx.popup) {
      buttons.push({ node, widget, label, usable, ...(ctx.bar ? { bar: ctx.bar } : {}) });
    }
    const keep = /button|bpf|mutex/i.test(widget) || isComment || isObj(node.embeddedEdit);
    if (keep && !ctx.kept) widgets.push(node);
    for (const v of Object.values(node)) {
      if (v && typeof v === 'object') {
        walk(v, { depth: ctx.depth + 1, usable, grid, kept: ctx.kept || keep, popup: ctx.popup || widget === 'bpfPopupButton', bar: isBar ? node : ctx.bar });
      }
    }
  };
  walk(body, { depth: 0, usable: true, grid: false, kept: false, popup: false });

  const actionOf = (label: string): AbsenceAction | undefined =>
    (Object.keys(ABSENCE_ACTION_LABELS) as AbsenceAction[]).find(
      (a) => ABSENCE_ACTION_LABELS[a].toLowerCase() === label.toLowerCase()
    );
  const press: AbsenceActions['press'] = {};
  const actions = buttons.map(({ node, widget, label, usable, bar }): AbsenceOfferedAction => {
    const action = actionOf(label);
    const valueIid = str(node.valueIid);
    const barId = str(bar?.id);
    let why: string | undefined;
    if (!action) why = 'no action here presses this button';
    else if (!usable) why = 'the button is hidden or disabled';
    else if (widget === 'bpfPopupButton') why = 'it opens a popup whose submit has not been captured';
    else if (widget !== 'bpfButton') why = `a ${widget} submit has not been captured for this page`;
    else if (bars.length !== 1 || !barId) why = 'the page does not have exactly one business-process button bar';
    else if (!valueIid || !flowKey || !pageId) why = 'the page does not give the ids a submit needs';
    else if (buttons.filter((b) => actionOf(b.label) === action).length > 1) why = `the page shows more than one ${label} button`;
    else press[action] = { flowKey, pageId, barId, label, valueIid };
    return { label, ...(action ? { action } : {}), widget, supported: !why, ...(why ? { why } : {}) };
  });

  const c = comments.length === 1 ? comments[0] : undefined;
  return {
    actions,
    press,
    ...(c ? { comment: { id: str(c.id)!, rich: c.widget === 'richTextAreaInput', required: c.required === true } } : {}),
    controls: {
      ...(pageId ? { bodyId: pageId } : {}),
      hasFlowKey: !!flowKey,
      widgets: redactTree(widgets) as unknown[],
    },
  };
}
