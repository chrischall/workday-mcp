// Shapes mirror a production tenant's "Complete Manager Evaluation" task
// (2026 year-end check-in), captured live 2026-12-01: the inbox landing page,
// the task wizard it opens, a rating section in each of the two layouts the
// wizard uses, a section with no rating, and the business-process toolbar.
// Ids, widget names and property names are faithful; people, comments and
// instance ids are invented.

const OPTIONS = [
  ['672$79', 'Leading'],
  ['672$80', 'Performing'],
  ['672$81', 'Inconsistently Performing'],
  ['672$82', 'New to TU'],
] as const;

/** A rating dropdown: options ids are `<fieldId>.<n>`, the selection is `selectedIds`. */
export function ratingList(
  id: string,
  opts: { selected?: string; required?: boolean; enabled?: boolean; hidden?: boolean; propertyName?: string } = {}
) {
  const instances = OPTIONS.map(([iid, text], i) => ({
    widget: 'dropDownSelectOption',
    instanceId: iid,
    text,
    altSortText: 'abcd'[i],
    id: `${id}.${346 + i}`,
  }));
  const sel = instances.find((o) => o.text === opts.selected);
  return {
    widget: 'dropDownSelectList',
    ecid: '56$597544',
    iid: '15$408924',
    label: 'Rating',
    ...(opts.required ? { required: true } : {}),
    ...(opts.enabled === false ? { enabled: false } : {}),
    ...(opts.hidden ? { hideAdvice: 'ALWAYS' } : {}),
    instances: sel ? instances.map((o) => (o === sel ? { ...o, selected: true } : o)) : instances,
    instanceCount: 4,
    ...(sel ? { selectedIds: [sel.id] } : {}),
    id,
    presuppliedInstances: true,
    propertyName: opts.propertyName ?? 'wd:Rating_Selected_for_Prompt_for_Rating--IS',
    remoteValidate: true,
    singular: true,
  };
}

const saveBar = (id: string, checked = false) => ({
  widget: 'mutexButtonBar',
  children: [
    {
      widget: 'mutexButton',
      ignoreRequiredFields: true,
      rule: 2,
      autosave: true,
      id: 'mutextButtonId',
      mutex: {
        widget: 'checkBoxInput',
        ecid: '56$600047',
        iid: '5$63494',
        label: 'Save for Later',
        value: checked,
        text: checked ? 'Yes' : '',
        id,
        propertyName: 'wd:Employee_Review_Save_for_Later',
      },
    },
  ],
  checkBox: true,
});

const envelope = (title: string, body: unknown, extra: Record<string, unknown> = {}) => ({
  widget: 'root',
  sessionSecureToken: 'SECRET-TOKEN',
  title: { widget: 'titleStaticText', text: title },
  currentUser: { widget: 'currentUser', iid: '247$1', label: 'Mo Manager' },
  body,
  ...extra,
});

/** The inbox item's page: a header naming the process, and a GET "Get Started". */
export function landingPage(employee = 'Pat Doe') {
  return envelope('Complete Manager Evaluation', {
    widget: 'vbox',
    iid: '6$127314',
    enabled: false,
    children: [
      {
        widget: 'stylizedHeader',
        headings: [
          {
            widget: 'monikerList',
            label: 'Associate Business Process',
            instances: [
              { widget: 'moniker', instanceId: '1007$9', text: `Manager Evaluation: 2026 Year-End Check In: ${employee}` },
            ],
            propertyName: 'wd:Worker_Event--IS',
          },
        ],
        subheadings: [
          { widget: 'text', label: 'Review Period', value: '06/01/2026 - 12/31/2026', propertyName: 'wd:Review_Period' },
        ],
      },
      {
        widget: 'richTextArea',
        value: '<p><b>If you are trying to save this form for later …</b></p>',
        propertyName: 'wd:Employee_Review_Help_Text',
      },
      {
        widget: 'commandButtonList',
        label: 'Get Started',
        children: [
          {
            widget: 'commandButton',
            iid: '1007$9',
            label: 'Get Started',
            uri: '/acme/inst/1007$9/rel-task/2998$40105',
            taskId: '2998$40105',
            httpMethod: 'GET',
            actionId: 'view',
          },
        ],
      },
    ],
  });
}

const SECTION_CTX = {
  feedback: '/acme/task-wizard/c1-x/2998$42935/context/25416!FB~',
  goals: '/acme/task-wizard/c1-x/2998$39122/context/25416!GO~',
  beliefs: '/acme/task-wizard/c1-x/2998$37642/context/25416!TB~',
  overall: '/acme/task-wizard/c1-x/2998$37760/context/25416!OP~',
  dev: '/acme/task-wizard/c1-x/2998$40925/context/25416!DP~',
};
export const SECTION_URI = Object.fromEntries(
  Object.entries(SECTION_CTX).map(([k, v]) => [k, `${v}.htmld`])
) as Record<keyof typeof SECTION_CTX, string>;
export const BPF_URI = '/acme/inst/1007$9/rel-task/2997$3683/bpf/parent/c1-x.htmld';
export const START_URI = '/acme/inst/1007$9/rel-task/2998$40105.htmld';

const wizSection = (uri: string, taskName: string, instructionalText: string) => ({
  widget: 'taskWizardSection',
  enabled: false,
  uri,
  sectionValidateUri: '/acme/task-wizard/c1-x/validate/1',
  instructionalText,
  propertyName: 'nyw:Task_Wizard_Task_Detail',
  taskName,
});

/** The wizard "Get Started" opens: its sections and the toolbar's embedded edit. */
export function wizardPage(employee = 'Pat Doe') {
  return envelope('Complete Manager Evaluation', {
    widget: 'vbox',
    enabled: false,
    children: [
      {
        widget: 'taskWizard',
        enabled: false,
        taskWizardSections: [
          wizSection(SECTION_CTX.feedback, 'Review Feedback', '<h2>Review the feedback.</h2>'),
          wizSection(SECTION_CTX.goals, 'Goals', '<h2>Consider progress toward goals.</h2>'),
          wizSection(SECTION_CTX.beliefs, 'TU Beliefs', '<h2>Reflect on how they delivered.</h2>'),
          wizSection(
            SECTION_CTX.overall,
            'Overall Performance',
            '<h2><span>Save the performance descriptors by</span><span class="emphasis"> December 4.</span>' +
              '<span> Following calibration, complete any updates and comments by </span>' +
              '<span class="emphasis">January 12</span>.</h2>'
          ),
          wizSection(SECTION_CTX.dev, 'Development Plan', '<h2>Review the development plan.</h2>'),
        ],
        taskWizardHeader: {
          widget: 'taskWizardHeader',
          subHeaderInstance: {
            widget: 'monikerList',
            instances: [
              { widget: 'moniker', instanceId: '1007$9', text: `Manager Evaluation: 2026 Year-End Check In: ${employee}` },
            ],
          },
          tertiaryHeaderLabel: '06/01/2026 - 12/31/2026',
        },
        summaryButton: {
          widget: 'commandButton',
          label: 'Review',
          uri: '/acme/inst/25520!R~/rel-task/2998$37735',
          httpMethod: 'GET',
        },
        embeddedEdit: { widget: 'embeddedEdit', uri: '/acme/inst/1007$9/rel-task/2997$3683/bpf/parent/c1-x' },
        validateUri: '/acme/task-wizard/c1-x/validate',
      },
    ],
  });
}

const flowExtra = { flowExecutionKey: 'e7s1', requestUri: '/acme/flowController', mode: 'EDIT' };

/**
 * A Goals / TU Beliefs section: "Manager Summary" (an editable required
 * Rating + Comment) beside a disabled "Employee Summary" (the self-review).
 */
export function summarySection(
  title: 'Goals' | 'TU Beliefs',
  opts: { manager?: string; employee?: string; managerComment?: string; employeeComment?: string; saved?: boolean } = {}
) {
  const fieldId = title === 'Goals' ? '1248' : '484';
  return envelope(
    title,
    {
      widget: 'vbox',
      iid: '6$16350',
      id: title === 'Goals' ? '1300' : '535',
      children: [
        saveBar(title === 'Goals' ? '1299/wd:Employee_Review_Save_for_Later' : '534/wd:Employee_Review_Save_for_Later', opts.saved),
        {
          widget: 'panel',
          iid: '6$118130',
          children: [
            {
              widget: 'hbox',
              children: [
                {
                  widget: 'fieldSet',
                  children: [
                    {
                      widget: 'panel',
                      label: 'Manager Summary',
                      title: { widget: 'titleStaticText', text: 'Manager Summary' },
                      children: [
                        { widget: 'number', hideAdvice: 'ALWAYS', enabled: false, label: 'Overall Rating Weight', value: 0, id: '486/wd:Section_Weighting' },
                        ratingList(fieldId, {
                          selected: opts.manager,
                          required: true,
                          propertyName: 'wd:Review_Rating_Calculated_or_Persisted--IS',
                        }),
                        {
                          widget: 'text',
                          enabled: false,
                          label: 'Rating Description',
                          ...(opts.manager ? { value: `${opts.manager}: described.` } : {}),
                          id: '486/wd:Qualification_Rating_Description',
                        },
                        {
                          widget: 'richTextAreaInput',
                          label: 'Comment',
                          ...(opts.managerComment ? { value: opts.managerComment } : {}),
                          id: '486/wd:Performance_Evaluation_Comment_Selected',
                        },
                      ],
                      id: '486',
                      propertyName: 'wd:Manager_Section_Evaluation',
                    },
                  ],
                },
                {
                  widget: 'fieldSet',
                  children: [
                    {
                      widget: 'panel',
                      enabled: false,
                      label: 'Employee Summary',
                      title: { widget: 'titleStaticText', text: 'Employee Summary' },
                      children: [
                        ratingList('461', {
                          selected: opts.employee,
                          enabled: false,
                          hidden: !opts.employee,
                          propertyName: 'wd:Review_Rating_Calculated_or_Persisted--IS',
                        }),
                        {
                          widget: 'richTextAreaInput',
                          enabled: false,
                          label: 'Comment',
                          ...(opts.employeeComment ? { value: opts.employeeComment } : {}),
                          id: '463/wd:Performance_Evaluation_Comment_Selected',
                        },
                      ],
                      id: '463',
                      propertyName: 'wd:Employee_Section_Evaluation',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    flowExtra
  );
}

/**
 * The Overall Performance section: a "Manager" panel whose hidden override
 * and calculated-rating fields sit beside the one visible, required Rating.
 */
export function overallSection(opts: { manager?: string; employeeComment?: string; saved?: boolean } = {}) {
  return envelope(
    'Overall Performance',
    {
      widget: 'vbox',
      iid: '6$16350',
      id: '334',
      children: [
        saveBar('333/wd:Employee_Review_Save_for_Later', opts.saved),
        {
          widget: 'hbox',
          children: [
            {
              widget: 'fieldSet',
              children: [
                {
                  widget: 'panel',
                  label: 'Manager',
                  title: { widget: 'titleStaticText', text: 'Manager' },
                  children: [
                    { widget: 'text', hideAdvice: 'ALWAYS', enabled: false, label: 'Calculated Rating', id: '322/wd:Calculated_Rating_and_Value' },
                    ratingList('311', {
                      selected: 'Leading',
                      hidden: true,
                      propertyName: 'wd:Override_Review_Rating_for_Manager--IS',
                    }),
                    { widget: 'checkBoxInput', hideAdvice: 'ALWAYS', label: 'Override Calculated Rating', value: false, id: '322/wd:Section_Rating_Level_Overridden' },
                    ratingList('313', { selected: opts.manager, required: true }),
                    { widget: 'numberInput', hideAdvice: 'ALWAYS', label: 'Rating', value: 0, id: '322/wd:Evaluation_Manual_Entry_Rating_for_Manager_Evaluation' },
                    {
                      widget: 'text',
                      enabled: false,
                      label: 'Rating Description',
                      ...(opts.manager ? { value: `${opts.manager}: described.` } : {}),
                      id: '322/wd:Qualification_Rating_Description_Selected',
                    },
                    { widget: 'richTextAreaInput', label: 'Comment', id: '322/wd:Evaluation_Comment_for_Manager_Evaluation' },
                  ],
                  id: '322',
                  propertyName: 'wd:Manager_Overall_Evaluation',
                },
              ],
            },
            {
              widget: 'fieldSet',
              children: [
                {
                  widget: 'panel',
                  enabled: false,
                  label: 'Employee',
                  title: { widget: 'titleStaticText', text: 'Employee' },
                  children: [
                    ratingList('262', { enabled: false, hidden: true }),
                    {
                      widget: 'richTextAreaInput',
                      enabled: false,
                      label: 'Comment',
                      ...(opts.employeeComment ? { value: opts.employeeComment } : {}),
                      id: '263/wd:Evaluation_Comment_for_Self_Evaluation',
                    },
                  ],
                  id: '263',
                  propertyName: 'wd:Employee_Overall_Evaluation',
                },
              ],
            },
          ],
        },
      ],
    },
    flowExtra
  );
}

/** A section with nothing to rate (Review Feedback, Development Plan). */
export function plainSection(title: string) {
  return envelope(
    title,
    {
      widget: 'vbox',
      id: '90',
      children: [{ widget: 'richTextArea', enabled: false, label: 'Plan', value: '<p>Grow.</p>' }],
    },
    flowExtra
  );
}

/** The wizard's business-process toolbar: Submit / Send Back / Save for Later. */
export function bpfPage() {
  return envelope(
    'BPF Toolbar for View Page',
    {
      widget: 'vbox',
      id: '849',
      children: [
        {
          widget: 'bpfToolbar',
          bpfButtonBar: {
            widget: 'bpfButtonBar',
            required: true,
            bpfButtons: [
              { widget: 'bpfButton', label: 'Submit', valueIid: '934$20', buttonClass: 2 },
              { widget: 'bpfPopupButton', label: 'Send Back', buttonClass: 1 },
              { widget: 'bpfButton', label: 'Save for Later', valueIid: '934$14', buttonClass: 1 },
            ],
            id: '837',
            propertyName: 'wd:Event_Record_Action_Selected--IS',
          },
        },
      ],
    },
    { flowExecutionKey: 'e9s1', mode: 'EDIT' }
  );
}

/** One "Complete Manager Evaluation" inbox item, as the inbox JSON API sends it. */
export function evaluationInboxItem(employee: string, iid: string) {
  return {
    relatedItem: {
      title: `Manager Evaluation: 2026 Year-End Check In: ${employee}`,
      createdDate: '2026-11-16T17:35:20.282Z',
      effectiveDate: '2026-12-31',
      itemType: { descriptor: 'Complete Manager Evaluation for Performance Review' },
    },
    taskToExecute: { label: 'Complete Manager Evaluation', uri: `/acme/d/inst/${iid}/rel-task/2997$274.htmld` },
    relatedTasks: [{ label: 'View Details', uri: `/acme/d/inst/795$${iid.split('$')[1]}/rel-task/2997$3463.htmld` }],
  };
}
