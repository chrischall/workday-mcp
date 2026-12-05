/**
 * The "Complete Manager Evaluation" task — a manager's year-end evaluation of
 * one direct report. Shapes captured live 2026-12-01; see docs/WORKDAY-API.md,
 * "Manager evaluations".
 *
 * The inbox item opens a landing page whose "Get Started" (a GET) opens a
 * task wizard. Each wizard section is its own GET-able EDIT page with a flow
 * key: the rating sections hold a "Manager" panel (an editable, required
 * Rating dropdown and a Comment) beside a disabled "Employee" panel (the
 * self-review). The Overall Performance panel also carries HIDDEN override
 * and calculated-rating fields; only the visible Rating is the descriptor.
 *
 * Like `parse.ts`, every reader takes an explicit ALLOWLIST of fields, so the
 * envelope's `sessionSecureToken` cannot ride out. The section and bar
 * readers do return the page's `flowExecutionKey` and field ids — the write
 * path needs them — and the client never hands those to a caller.
 */
import { asString, isRecord as isObj } from '@chrischall/mcp-utils';
import { readPlainText, readRichText } from './rich-text.js';

type Obj = Record<string, unknown>;

/** A non-blank string, trimmed (the shared narrowing). */
const str = (v: unknown): string | undefined => asString(v, { trim: true });
const isHidden = (n: Obj): boolean => n.hideAdvice === 'ALWAYS';

/** Every object in a widget tree, depth-first (bounded). */
function nodes(root: unknown, maxDepth = 60): Obj[] {
  const out: Obj[] = [];
  const walk = (node: unknown, depth: number): void => {
    if (depth > maxDepth) return;
    if (Array.isArray(node)) {
      for (const n of node) walk(n, depth + 1);
      return;
    }
    if (!isObj(node)) return;
    out.push(node);
    for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  walk(root, 0);
  return out;
}

const byWidget = (root: unknown, widget: string): Obj[] => nodes(root).filter((n) => n.widget === widget);

/** A Workday data uri with `.htmld` appended (most uris 404 without it). */
function htmld(uri: string | undefined): string | undefined {
  if (!uri) return undefined;
  const bare = uri.split('#')[0]!;
  return /\.htmld(\?|$)/.test(bare) ? bare : bare.replace(/(\?|$)/, '.htmld$1');
}

function pageTitle(root: Obj): string | undefined {
  return str(root.title) ?? (isObj(root.title) ? str(root.title.text) : undefined);
}

/** "Manager Evaluation: 2026 Year-End Check In: Pat Doe" → "Pat Doe". */
function employeeOf(title: string | undefined): string | undefined {
  if (!title) return undefined;
  const i = title.lastIndexOf(':');
  return i >= 0 ? str(title.slice(i + 1)) : undefined;
}

export interface EvaluationLanding {
  title?: string;
  employee?: string;
  reviewPeriod?: string;
  /** The "Get Started" GET that opens the wizard. */
  startUri?: string;
}

/** The inbox item's page: what it is, for whom, and how to open the form. */
export function parseEvaluationLanding(root: unknown): EvaluationLanding {
  if (!isObj(root) || !isObj(root.body)) return {};
  const header = byWidget(root.body, 'stylizedHeader')[0];
  const moniker = header
    ? nodes(header.headings).find((n) => n.widget === 'moniker' && str(n.text))
    : undefined;
  const title = str(moniker?.text);
  const period = header
    ? nodes(header.subheadings).find((n) => /review period/i.test(str(n.label) ?? ''))
    : undefined;
  const start = byWidget(root.body, 'commandButton').find(
    (b) => /get started/i.test(str(b.label) ?? '') && str(b.httpMethod)?.toUpperCase() === 'GET'
  );
  const employee = employeeOf(title);
  const reviewPeriod = str(period?.value);
  const startUri = htmld(str(start?.uri));
  return {
    ...(title ? { title } : {}),
    ...(employee ? { employee } : {}),
    ...(reviewPeriod ? { reviewPeriod } : {}),
    ...(startUri ? { startUri } : {}),
  };
}

export interface EvaluationWizardSection {
  label: string;
  /** GET-able section page. PER LOAD: the uri embeds the wizard's page
   *  context, so it is only good for the wizard read it came from. */
  uri: string;
  /** The section's instructions as plain text (they carry the deadlines). */
  instructions?: string;
}

export interface EvaluationWizard {
  title?: string;
  employee?: string;
  reviewPeriod?: string;
  sections: EvaluationWizardSection[];
  /** The embedded business-process toolbar (Submit / Save for Later). */
  bpfUri?: string;
}

/** The wizard "Get Started" opens: its sections, and the toolbar page. */
export function parseEvaluationWizard(root: unknown): EvaluationWizard {
  if (!isObj(root) || !isObj(root.body)) return { sections: [] };
  const wizard = byWidget(root.body, 'taskWizard')[0];
  if (!wizard) return { sections: [] };
  const sections: EvaluationWizardSection[] = [];
  for (const sec of nodes(wizard.taskWizardSections).filter((n) => n.widget === 'taskWizardSection')) {
    const uri = htmld(str(sec.uri));
    const label = str(sec.taskName) ?? str(sec.label);
    if (!uri || !label) continue;
    const instructions = str(readPlainText(str(sec.instructionalText) ?? ''));
    sections.push({ label, uri, ...(instructions ? { instructions } : {}) });
  }
  const header = isObj(wizard.taskWizardHeader) ? wizard.taskWizardHeader : undefined;
  const title = header ? str(nodes(header.subHeaderInstance).find((n) => n.widget === 'moniker')?.text) : undefined;
  const reviewPeriod = header ? str(header.tertiaryHeaderLabel) : undefined;
  const bpfUri = isObj(wizard.embeddedEdit) ? htmld(str(wizard.embeddedEdit.uri)) : undefined;
  const employee = employeeOf(title);
  return {
    ...(title ? { title } : {}),
    ...(employee ? { employee } : {}),
    ...(reviewPeriod ? { reviewPeriod } : {}),
    sections,
    ...(bpfUri ? { bpfUri } : {}),
  };
}

export interface EvaluationRatingField {
  /** The dropdown's field id — PER PAGE LOAD (renumbered on every render). */
  fieldId: string;
  required: boolean;
  /** In Workday's order; a write posts the option's `instanceId`. */
  options: Array<{ text: string; instanceId: string }>;
  /** The saved descriptor, if any. */
  current?: string;
}

export interface EvaluationSection {
  title?: string;
  /** The page body's id — what `_eventId_autosave` names. */
  pageId?: string;
  flowKey?: string;
  /** The "Save for Later" checkbox the autosave flips. */
  saveForLater?: { id: string; checked: boolean };
  manager?: {
    rating?: EvaluationRatingField;
    ratingDescription?: string;
    comment?: string;
    commentRequired: boolean;
  };
  employee?: { rating?: string; comment?: string };
}

/** The panels of a section, split into the manager's (editable) and the
 *  employee's (disabled self-review), by their headings. */
function panels(body: Obj): { manager?: Obj; employee?: Obj } {
  const all = byWidget(body, 'panel').filter((p) => str(p.label));
  return {
    manager: all.find((p) => /^manager\b/i.test(str(p.label)!)),
    employee: all.find((p) => /^employee\b/i.test(str(p.label)!)),
  };
}

const visibleRatings = (panel: Obj): Obj[] =>
  byWidget(panel, 'dropDownSelectList').filter((d) => !isHidden(d) && /rating/i.test(str(d.label) ?? ''));

function selectedText(list: Obj): string | undefined {
  const ids = Array.isArray(list.selectedIds) ? list.selectedIds.filter((s): s is string => typeof s === 'string') : [];
  const opts = Array.isArray(list.instances) ? list.instances.filter(isObj) : [];
  return str(opts.find((o) => ids.includes(str(o.id) ?? ''))?.text);
}

const visibleComment = (panel: Obj): Obj | undefined =>
  byWidget(panel, 'richTextAreaInput').find((c) => !isHidden(c) && /comment/i.test(str(c.label) ?? ''));

/** One wizard section: the manager's rating field and comment, the
 *  employee's self-review, and the handles a save needs. */
export function parseEvaluationSection(root: unknown): EvaluationSection {
  if (!isObj(root) || !isObj(root.body)) return {};
  const body = root.body;
  const title = pageTitle(root);
  const pageId = str(body.id);
  const flowKey = str(root.flowExecutionKey);
  const mutex = byWidget(body, 'mutexButton')
    .map((b) => (isObj(b.mutex) ? b.mutex : undefined))
    .find((m) => m && /save for later/i.test(str(m.label) ?? ''));
  const saveId = str(mutex?.id);
  const { manager: mp, employee: ep } = panels(body);

  let manager: EvaluationSection['manager'];
  if (mp) {
    const list = visibleRatings(mp).find((d) => d.enabled !== false);
    let rating: EvaluationRatingField | undefined;
    const fieldId = list ? str(list.id) : undefined;
    if (list && fieldId) {
      const options = (Array.isArray(list.instances) ? list.instances.filter(isObj) : [])
        .map((o) => ({ text: str(o.text) ?? '', instanceId: str(o.instanceId) ?? '' }))
        .filter((o) => o.text && o.instanceId);
      const current = selectedText(list);
      rating = { fieldId, required: list.required === true, options, ...(current ? { current } : {}) };
    }
    const desc = byWidget(mp, 'text').find((t) => !isHidden(t) && /rating description/i.test(str(t.label) ?? ''));
    const ratingDescription = str(desc?.value);
    const c = visibleComment(mp);
    const comment = str(readRichText(str(c?.value) ?? ''));
    manager = {
      ...(rating ? { rating } : {}),
      ...(ratingDescription ? { ratingDescription } : {}),
      ...(comment ? { comment } : {}),
      commentRequired: c?.required === true,
    };
  }

  let employee: EvaluationSection['employee'];
  if (ep) {
    const shown = visibleRatings(ep)[0];
    const rating = shown ? selectedText(shown) : undefined;
    const comment = str(readRichText(str(visibleComment(ep)?.value) ?? ''));
    if (rating || comment) employee = { ...(rating ? { rating } : {}), ...(comment ? { comment } : {}) };
  }

  return {
    ...(title ? { title } : {}),
    ...(pageId ? { pageId } : {}),
    ...(flowKey ? { flowKey } : {}),
    ...(saveId ? { saveForLater: { id: saveId, checked: mutex?.value === true } } : {}),
    ...(manager ? { manager } : {}),
    ...(employee ? { employee } : {}),
  };
}

export interface EvaluationBar {
  pageId: string;
  flowKey: string;
  barId: string;
  submit: string;
  save: string;
}

/** The business-process toolbar: the Submit / Save for Later buttons the
 *  evaluation's Submit is pressed with. Undefined without a Submit button. */
export function parseEvaluationBar(root: unknown): EvaluationBar | undefined {
  if (!isObj(root) || !isObj(root.body)) return undefined;
  const bar = byWidget(root.body, 'bpfButtonBar').find((b) => str(b.id));
  if (!bar) return undefined;
  const buttons = (Array.isArray(bar.bpfButtons) ? bar.bpfButtons : []).filter(isObj);
  const submit = str(buttons.find((b) => b.widget === 'bpfButton' && /^submit$/i.test(str(b.label) ?? ''))?.valueIid);
  const save = str(buttons.find((b) => /save for later/i.test(str(b.label) ?? ''))?.valueIid);
  const pageId = str(root.body.id);
  const flowKey = str(root.flowExecutionKey);
  const barId = str(bar.id);
  if (!submit || !save || !pageId || !flowKey || !barId) return undefined;
  return { pageId, flowKey, barId, submit, save };
}
