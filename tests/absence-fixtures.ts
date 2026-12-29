// An "Absence Request" review page and its details page.
//
// NOT a live capture. What is known from a real page: the task ids, the two
// grids ("Request Details", "Previous Time Off Requests"), and the Process
// History step ("Approval by Manager" / "Awaiting Action"). The buttons and
// comment field are ASSUMED to be the widgets Workday's other
// business-process forms were captured with (`bpfButtonBar`,
// `bpfPopupButton`, `textAreaInput`). The button values here are invented.
// People and ids are invented.

type Obj = Record<string, unknown>;

export const REVIEW_URI = '/acme/inst/780$11/rel-task/2997$697.htmld';
export const DETAILS_URI = '/acme/inst/795$11/rel-task/2997$3463.htmld';

export function grid(label: string, columns: string[], rows: string[][], extra: Obj = {}): Obj {
  return {
    widget: 'grid',
    label,
    columns: columns.map((c, i) => ({ widget: 'column', label: c, columnId: `9.${i}` })),
    rows: rows.map((r) => ({
      widget: 'row',
      cellsMap: Object.fromEntries(r.map((v, i) => [`9.${i}`, { widget: 'text', value: v }])),
    })),
    rowCount: rows.length,
    ...extra,
  };
}

export const BUTTONS: Obj[] = [
  { widget: 'bpfButton', label: 'Approve', valueIid: '934$901', buttonClass: 2 },
  { widget: 'bpfButton', label: 'Deny', valueIid: '934$902', buttonClass: 1 },
  { widget: 'bpfPopupButton', label: 'Send Back', buttonClass: 1 },
];

/** The decision bar as a LIVE review page sent it (2026-12-18; ids and people
 *  invented): Approve is a plain button, and Send Back and Deny each carry a
 *  popup holding its own comment box and its own Submit / Cancel bar. */
const popup = (label: string, boxId: string, boxProperty: string, submitIid: string): Obj => ({
  widget: 'bpfPopupButton',
  label,
  buttonClass: 1,
  launchTrigger: { widget: 'numberInput', label: 'Popup Launch Trigger', value: 0, id: `${boxId}/wd:Popup_Launch_Trigger` },
  content: {
    widget: 'vbox',
    children: [
      { widget: 'textAreaInput', label: 'Reason', id: `${boxId}/${boxProperty}`, propertyName: boxProperty },
      {
        widget: 'bpfButtonBar',
        bpfButtons: [
          { widget: 'bpfButton', label: 'Submit', valueIid: submitIid, buttonClass: 1 },
          { widget: 'bpfCloseButton', label: 'Cancel' },
        ],
      },
    ],
  },
});
export const LIVE_BUTTONS: Obj[] = [
  { widget: 'bpfButton', label: 'Approve', valueIid: '934$901', buttonClass: 2, hideExceptions: true },
  popup('Send Back', '72', 'wd:Send_Back_Reason', '934$903'),
  popup('Deny', '73', 'wd:Comment_Text', '934$902'),
];

export const COMMENT: Obj = { widget: 'textAreaInput', label: 'Comment', id: '71/wd:Comment', value: '' };

export const DETAIL_COLUMNS = ['Date', 'Day of the Week', 'Type', 'Requested', 'Unit of Time'];
export const DETAIL_ROWS = [
  ['12/28/2026', 'Monday', 'Vacation', '8', 'Hours'],
  ['12/29/2026', 'Tuesday', 'Vacation', '4', 'Hours'],
];

export interface ReviewOptions {
  buttons?: Obj[] | null;
  comment?: Obj | null;
  rows?: string[][];
  gridExtra?: Obj;
  extra?: Obj[];
}

export function reviewPage(o: ReviewOptions = {}): Obj {
  const buttons = o.buttons === undefined ? BUTTONS : o.buttons;
  const comment = o.comment === undefined ? COMMENT : o.comment;
  return {
    widget: 'root',
    title: { widget: 'title', text: 'Review Absence Request' },
    sessionSecureToken: 'SECRET-TOKEN',
    flowExecutionKey: 'e5s1',
    body: {
      widget: 'vbox',
      id: '60',
      children: [
        { widget: 'text', label: 'Balance as of 12/29/2026', value: '40 Hours' },
        grid('Request Details', DETAIL_COLUMNS, o.rows ?? DETAIL_ROWS, o.gridExtra),
        grid('Previous Time Off Requests', ['Date', 'Type', 'Requested', 'Unit of Time', 'Status'], [
          ['11/27/2026', 'Vacation', '8', 'Hours', 'Approved'],
        ]),
        ...(comment ? [comment] : []),
        ...(buttons
          ? [{ widget: 'bpfToolbar', bpfButtonBar: { widget: 'bpfButtonBar', id: '65', bpfButtons: buttons } }]
          : []),
        ...(o.extra ?? []),
      ],
    },
  };
}

/** A process history as [step, status] pairs. */
export type Steps = Array<[step: string, status: string]>;

const NOT_REQUIRED_TAIL: Steps = Array.from({ length: 6 }, (_, i) => [`Later Step ${i + 1}`, 'Not Required']);

/** The step order of a request its manager has decided (order and statuses as
 *  read live 2026-12-29; the later steps' names are invented). */
export const decidedSteps = (status: string): Steps => [
  ['Request Time Off', 'Step Completed'],
  ['Approval by Absence Partner', 'Not Required'],
  ['Approval by Manager', status],
  ...NOT_REQUIRED_TAIL,
];

export function detailsPage(status = 'Awaiting Action', person = 'Morgan Lane (Manager)', steps?: Steps): Obj {
  return {
    widget: 'root',
    title: { widget: 'title', text: 'View Event Absence Request: Avery Stone' },
    sessionSecureToken: 'SECRET-TOKEN',
    body: {
      widget: 'vbox',
      id: '80',
      children: [
        grid(
          'Process History',
          ['Process', 'Step', 'Status', 'Completed On', 'Person'],
          steps?.map(([step, s]) => ['Absence Request', step, s, '', '0']) ?? [
            ['Absence Request', 'Absence Request', 'Step Completed', '12/01/2026', 'Avery Stone'],
            ['Absence Request', 'Approval by Manager', status, '', person],
          ]
        ),
      ],
    },
  };
}

export function absenceInboxItem(employee: string, n: string, task = 'Review', effective?: string): Obj {
  return {
    relatedItem: {
      title: `Absence Request: ${employee}`,
      createdDate: '2026-12-01T15:00:00.000Z',
      ...(effective ? { effectiveDate: effective } : {}),
      itemType: { descriptor: 'Request Time Off' },
    },
    taskToExecute: { label: task, uri: `/acme/d/inst/780$${n}/rel-task/2997$697.htmld` },
    relatedTasks: [{ label: 'View Details', uri: `/acme/d/inst/795$${n}/rel-task/2997$3463.htmld` }],
  };
}
