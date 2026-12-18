// Every registrar src/index.ts wires, over a stub client — for the contract
// tests that read the served tools/list in-process.
import type { McpServer } from '@modelcontextprotocol/server';
import { WorkdayClient } from '../src/client.js';
import { registerHealthcheckTools } from '../src/tools/healthcheck.js';
import { registerAppsTools } from '../src/tools/apps.js';
import { registerTaskTools } from '../src/tools/task.js';
import { registerPeopleTools } from '../src/tools/people.js';
import { registerRawTools } from '../src/tools/raw.js';
import { registerReviewTools } from '../src/tools/review.js';
import { registerRequestTools } from '../src/tools/requests.js';
import { registerBenefitTools } from '../src/tools/benefits.js';
import { registerReportTools } from '../src/tools/reports.js';
import { registerFeedbackTools } from '../src/tools/feedback.js';
import { registerEvaluationTools } from '../src/tools/evaluation.js';
import { registerAbsenceTools } from '../src/tools/absence.js';
import type { BridgeProbeResult, BridgeStatus, WorkdayTransport } from '../src/transport.js';

class StubTransport implements WorkdayTransport {
  async start(): Promise<void> {}
  async close(): Promise<void> {}
  async fetch() {
    return { status: 200, body: '{}', url: 'https://wd5.myworkday.com/x' };
  }
  async runProbe(): Promise<BridgeProbeResult> {
    return {} as BridgeProbeResult;
  }
  status(): BridgeStatus {
    return {} as BridgeStatus;
  }
}

/** Register every tool on `server` over `client` (default: a stub client on tenant `acme`). */
export function registerAll(server: McpServer, client = new WorkdayClient({ transport: new StubTransport(), tenant: 'acme' })): void {
  registerHealthcheckTools(server, client);
  registerAppsTools(server, client);
  registerTaskTools(server, client);
  registerPeopleTools(server, client);
  registerRawTools(server, client);
  registerReviewTools(server, client);
  registerRequestTools(server, client);
  registerBenefitTools(server, client);
  registerReportTools(server, client);
  registerFeedbackTools(server, client);
  registerEvaluationTools(server, client);
  registerAbsenceTools(server, client);
}

export const REGISTRARS = (server: McpServer): void => registerAll(server);
