import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  CONFIRM_FLOW_SENTENCE,
  CONFIRM_INJECTION_RULE,
  confirmTokenParam,
  confirmWrite,
} from '@chrischall/mcp-utils';
import type { WorkdayClient } from '../client.js';
import { untrustedDescription, untrustedResponse, viewArg, viewResponse } from '../view.js';
import { workMeta } from './hints.js';

/**
 * Manager evaluations — the "Complete Manager Evaluation" step of a direct
 * report's performance review: read the form, and — behind the fleet confirm
 * gate — set its descriptors and Save for Later (the default) or Submit.
 *
 * Scope is your own inbox: only a "Complete Manager Evaluation" task waiting
 * for you (Workday assigns that step to the employee's manager) can be read
 * or written. The token is bound to the evaluation, the action, the exact
 * descriptors, the preview, and a hash of every saved descriptor from a
 * FRESH read.
 */
export function registerEvaluationTools(server: McpServer, client: WorkdayClient): void {
  server.registerTool(
    'workday_get_manager_evaluation',
    {
      title: 'Read a manager evaluation',
      description: untrustedDescription(
        'List the manager evaluations waiting for you ("Complete Manager Evaluation" tasks for your direct ' +
          'reports, e.g. a year-end check-in); or pass `evaluation` (the employee\'s name, or the inbox ' +
          '`uri` / `detailsUri`) to read one — each rated section (Goals, Beliefs, Overall Performance, …) ' +
          'with its saved descriptor, the descriptors Workday offers, your comment, the employee\'s ' +
          'self-review, and the section instructions (which carry the deadlines). Read-only: opening the ' +
          'form saves nothing.'
      ),
      _meta: workMeta('lookup', {
        aliases: ['manager evaluation', 'performance review', 'year-end review', 'performance descriptor', 'rating'],
      }),
      annotations: {
        title: 'Read a manager evaluation',
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
      inputSchema: z.object({
        view: viewArg(),
        evaluation: z
          .string()
          .min(1)
          .optional()
          .describe('The employee\'s name (or part, e.g. "Pat"), or the inbox `uri` / `detailsUri`. Omit to list.'),
      }),
    },
    async ({ evaluation, view }) =>
      viewResponse(
        view,
        evaluation
          ? await client.getManagerEvaluation(evaluation)
          : { evaluations: await client.listManagerEvaluations() }
      )
  );

  server.registerTool(
    'workday_update_manager_evaluation',
    {
      title: 'Set the descriptors on a manager evaluation',
      description:
        'Set the performance descriptors on one of your manager evaluations and Save for Later ' +
        '(`action: "save"`, the default — it stays in your inbox and can be changed again) or Submit it ' +
        '(`action: "submit"` — sends it on in Workday; only when everything is final). `descriptors` maps a ' +
        'section (e.g. "Goals", "TU Beliefs", "Overall Performance") to a descriptor the form lists ' +
        '(see `workday_get_manager_evaluation`); unchanged ones are skipped. Comments are not changed. ' +
        'After the write the evaluation is re-read to report what Workday holds. ' +
        `${CONFIRM_FLOW_SENTENCE} ${CONFIRM_INJECTION_RULE}`,
      _meta: workMeta('change', {
        aliases: ['rate employee', 'performance descriptor', 'manager evaluation', 'year-end review', 'save review'],
      }),
      annotations: {
        title: 'Set the descriptors on a manager evaluation',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      inputSchema: z.object({
        evaluation: z.string().min(1).describe('The employee\'s name, or the inbox `uri` / `detailsUri`.'),
        descriptors: z
          .record(z.string(), z.string())
          .default({})
          .describe('Section → descriptor, e.g. `{ "Goals": "Performing", "Overall Performance": "Performing" }`.'),
        action: z
          .enum(['save', 'submit'])
          .default('save')
          .describe('`save` = Save for Later (default; stays open); `submit` = Submit (sends it on).'),
        confirmToken: confirmTokenParam,
      }),
    },
    async ({ evaluation, descriptors, action, confirmToken }, ctx) => {
      // Re-plan from a FRESH read on every call, so the token binds the
      // evaluation as it is now.
      const plan = await client.planManagerEvaluationUpdate(evaluation, descriptors, action);
      const who = plan.preview.employee;
      const gate = await confirmWrite(ctx, {
        tool: 'workday_update_manager_evaluation',
        action: action === 'submit' ? 'evaluation.submit' : 'evaluation.save',
        summary:
          action === 'submit'
            ? `Submit the manager evaluation for ${who}${plan.preview.changes.length ? ' with the changes below' : ' as it stands'}`
            : `Save the manager evaluation for ${who} for later with the changes below`,
        account: `${client.host}/${client.tenant}`,
        target: plan.uri,
        revision: plan.revision,
        payload: plan.preview,
        args: { evaluation, descriptors, action },
        ...(action === 'submit'
          ? {
              preview: {
                warning:
                  'Submit sends the evaluation on in Workday. It cannot be changed here afterwards — it must be ' +
                  'sent back to you in Workday first (the form asks that nothing be submitted until it is final). ' +
                  'This server\'s Submit has not yet been exercised against a live evaluation.',
              },
            }
          : {}),
        confirmToken,
      });
      if (gate) return gate;
      return untrustedResponse(await client.applyManagerEvaluationUpdate(plan));
    }
  );
}
