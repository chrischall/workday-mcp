import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  CONFIRM_FLOW_SENTENCE,
  CONFIRM_INJECTION_RULE,
  confirmTokenParam,
  confirmWrite,
} from '@chrischall/mcp-utils';
import type { WorkdayClient } from '../client.js';
import { ABSENCE_ACTION_LABELS } from '../parse-absence.js';
import { untrustedDescription, untrustedResponse, viewArg, viewResponse } from '../view.js';
import { workMeta } from './hints.js';

const REQUEST = 'The employee\'s name (or part, e.g. "Avery"), or the inbox `uri` / `detailsUri`.';

const effectiveArg = () =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.')
    .optional()
    .describe('Only the request with this `effective` date (YYYY-MM-DD), to tell one employee\'s requests apart.');

/**
 * Absence requests waiting for your decision: read one, and — behind the
 * fleet confirm gate — approve, deny or send it back.
 *
 * The write presses a button the live page itself offers, with the ids that
 * page gives, and refuses when the page offers none it knows how to press.
 * One request per call.
 */
export function registerAbsenceTools(server: McpServer, client: WorkdayClient): void {
  server.registerTool(
    'workday_get_absence_request',
    {
      title: 'Read an absence request',
      description: untrustedDescription(
        'List the absence (time off) requests awaiting your review, or with `category: "archive"` the ones already ' +
          'handled (an empty default list does not mean a request does not exist); or pass `request` to read one — the ' +
          'employee, each date with type, amount and unit, the total, any balance shown, previous requests ' +
          'with status, the process history, and the `actions` the page offers (`supported` says whether ' +
          '`workday_review_absence_request` can press it). `request` finds handled requests too. Read-only.'
      ),
      _meta: workMeta('lookup', {
        aliases: ['time off request', 'absence request', 'vacation request', 'pto approval', 'leave request'],
      }),
      annotations: {
        title: 'Read an absence request',
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
      inputSchema: z.object({
        view: viewArg(),
        request: z.string().min(1).optional().describe(`${REQUEST} Omit to list.`),
        category: z
          .enum(['actions', 'archive'])
          .default('actions')
          .describe(
            'What to list: `actions` (default) for requests awaiting you, `archive` for handled ones. Ignored with ' +
              '`request`, which searches both.'
          ),
        effective: effectiveArg(),
        includeStatus: z
          .boolean()
          .default(false)
          .describe(
            'When listing, add each request\'s `status` (Approved, Denied, …). Reads one page per request, for the ' +
              'first 25; `statusesRead` says when there were more.'
          ),
        includeControls: z
          .boolean()
          .default(false)
          .describe(
            'Add `controls`: the page\'s raw button, comment and toolbar widgets, secrets redacted. For working out ' +
              'why an action is not supported.'
          ),
      }),
    },
    async ({ request, category, effective, includeStatus, includeControls, view }) => {
      if (effective && !request) throw new Error('`effective` picks one of an employee\'s requests: give `request` too.');
      return viewResponse(
        view,
        request
          ? await client.getAbsenceRequest(request, { includeControls, effective })
          : await client.listAbsenceRequests(category, { includeStatus })
      );
    }
  );

  server.registerTool(
    'workday_review_absence_request',
    {
      title: 'Approve, deny or send back an absence request',
      description:
        'Approve, deny or send back ONE absence (time off) request awaiting your review. `comment` is required to ' +
        'deny or send back. It presses the button the live Workday page offers and refuses, sending nothing, when ' +
        'the page does not offer that action in a form this server knows, or the request no longer awaits you. ' +
        'Afterwards the request is re-read to report the step\'s new status. ' +
        `${CONFIRM_FLOW_SENTENCE} ${CONFIRM_INJECTION_RULE}`,
      _meta: workMeta('change', {
        aliases: ['approve time off', 'approve pto', 'deny time off', 'send back absence request', 'approve vacation'],
      }),
      annotations: {
        title: 'Approve, deny or send back an absence request',
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
      inputSchema: z.object({
        request: z.string().min(1).describe(REQUEST),
        effective: effectiveArg(),
        action: z.enum(['approve', 'deny', 'send_back']).describe('The decision.'),
        comment: z.string().optional().describe('Comment to the employee. Required for `deny` and `send_back`.'),
        confirmToken: confirmTokenParam,
      }),
    },
    async ({ request, effective, action, comment, confirmToken }, ctx) => {
      // Re-plan from a FRESH read on every call: a request that stopped
      // awaiting the user fails here, before any token is honoured.
      const plan = await client.planAbsenceReview(request, action, comment, effective);
      const gate = await confirmWrite(ctx, {
        tool: 'workday_review_absence_request',
        action: `absence.${action}`,
        summary: `${ABSENCE_ACTION_LABELS[action]}: the absence request from ${plan.preview.employee}`,
        account: `${client.host}/${client.tenant}`,
        target: plan.item.uri,
        revision: plan.revision,
        payload: plan.preview,
        args: { request, effective, action, comment },
        preview: {
          warning:
            'This decision is sent on in Workday and cannot be undone here. This server\'s absence review has not yet ' +
            'been exercised against a live request.',
        },
        confirmToken,
      });
      if (gate) return gate;
      return untrustedResponse(await client.applyAbsenceReview(plan));
    }
  );
}
