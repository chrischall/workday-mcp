import { describe, it, expect, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/server';
import { WorkdayClient } from '../src/client.js';
import { registerEvaluationTools } from '../src/tools/evaluation.js';
import type { BridgeProbeResult, BridgeStatus, WorkdayTransport } from '../src/transport.js';

/** A caller that cannot be prompted → the two-phase confirm-token flow. */
const NO_ELICIT_CTX = { mcpReq: { envelope: { 'io.modelcontextprotocol/clientCapabilities': {} } } };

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

type Cb = (args: Record<string, unknown>, ctx: unknown) => Promise<{ content: Array<{ text: string }>; isError?: boolean }>;

function harness() {
  const tools = new Map<string, { cb: Cb; config: { annotations?: Record<string, unknown>; description?: string } }>();
  const server = {
    registerTool: (name: string, config: never, cb: Cb) => tools.set(name, { cb, config }),
  } as unknown as McpServer;
  const client = new WorkdayClient({ transport: new StubTransport(), tenant: 'acme', host: 'wd5.myworkday.com' });
  registerEvaluationTools(server, client);
  return { client, tools };
}

const plan = (action: 'save' | 'submit' = 'save', revision = 'rev-1') => ({
  uri: '/acme/inst/1007$9/rel-task/2997$274.htmld',
  preview: {
    employee: 'Pat Doe',
    action,
    changes: [{ section: 'Goals', from: null, to: 'Performing' }],
  },
  revision,
});

const result = {
  employee: 'Pat Doe',
  action: 'save' as const,
  changes: [{ section: 'Goals', from: null, to: 'Performing' }],
  descriptors: { Goals: 'Performing' },
  status: 'open' as const,
  verified: true,
  verification: 'ok',
};

const parse = (r: { content: Array<{ text: string }> }) => JSON.parse(r.content[0].text);
const ARGS = { evaluation: 'Pat Doe', descriptors: { Goals: 'Performing' } };

describe('workday_get_manager_evaluation', () => {
  it('is read-only', () => {
    expect(harness().tools.get('workday_get_manager_evaluation')?.config.annotations).toMatchObject({
      readOnlyHint: true,
    });
  });

  it('lists your open evaluations when no evaluation is named', async () => {
    const { client, tools } = harness();
    vi.spyOn(client, 'listManagerEvaluations').mockResolvedValue([
      { employee: 'Pat Doe', title: 'Manager Evaluation: 2026: Pat Doe', uri: '/acme/x.htmld' },
    ]);
    const res = parse(await tools.get('workday_get_manager_evaluation')!.cb({}, {}));
    expect(JSON.stringify(res)).toContain('Pat Doe');
    expect(res.untrusted_content).toBe(true);
  });
});

describe('workday_update_manager_evaluation — confirm-token gated', () => {
  it('is a declared, non-destructive write', () => {
    expect(harness().tools.get('workday_update_manager_evaluation')?.config.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
  });

  it('defaults to save', () => {
    const { tools } = harness();
    const schema = (tools.get('workday_update_manager_evaluation')!.config as { inputSchema: { parse: (v: unknown) => { action: string } } })
      .inputSchema;
    expect(schema.parse(ARGS).action).toBe('save');
  });

  it('phase 1 returns a preview and a token, and writes NOTHING', async () => {
    const { client, tools } = harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate');
    const res = parse(await tools.get('workday_update_manager_evaluation')!.cb(ARGS, NO_ELICIT_CTX));
    expect(res.status).toBe('confirmation-required');
    expect(typeof res.confirmToken).toBe('string');
    expect(JSON.stringify(res.preview)).toContain('Pat Doe');
    expect(JSON.stringify(res.preview)).toContain('Performing');
    expect(apply).not.toHaveBeenCalled();
  });

  it('phase 2 with the token writes exactly once', async () => {
    const { client, tools } = harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
    const tool = tools.get('workday_update_manager_evaluation')!;
    const first = parse(await tool.cb(ARGS, NO_ELICIT_CTX));
    const second = parse(await tool.cb({ ...ARGS, confirmToken: first.confirmToken }, NO_ELICIT_CTX));
    expect(apply).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(second)).toContain('Performing');
  });

  it('refuses a token minted for another state of the evaluation', async () => {
    const { client, tools } = harness();
    const planSpy = vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('save', 'rev-1'));
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
    const tool = tools.get('workday_update_manager_evaluation')!;
    const first = parse(await tool.cb(ARGS, NO_ELICIT_CTX));
    planSpy.mockResolvedValue(plan('save', 'rev-2'));
    await tool.cb({ ...ARGS, confirmToken: first.confirmToken }, NO_ELICIT_CTX);
    expect(apply).not.toHaveBeenCalled();
  });

  it('refuses a save token replayed as a submit', async () => {
    const { client, tools } = harness();
    const planSpy = vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('save'));
    const apply = vi.spyOn(client, 'applyManagerEvaluationUpdate').mockResolvedValue(result);
    const tool = tools.get('workday_update_manager_evaluation')!;
    const first = parse(await tool.cb(ARGS, NO_ELICIT_CTX));
    planSpy.mockResolvedValue(plan('submit'));
    await tool.cb({ ...ARGS, action: 'submit', confirmToken: first.confirmToken }, NO_ELICIT_CTX);
    expect(apply).not.toHaveBeenCalled();
  });

  it('warns in the preview that a submit cannot be undone here', async () => {
    const { client, tools } = harness();
    vi.spyOn(client, 'planManagerEvaluationUpdate').mockResolvedValue(plan('submit'));
    const res = parse(await tools.get('workday_update_manager_evaluation')!.cb({ ...ARGS, action: 'submit' }, NO_ELICIT_CTX));
    expect(JSON.stringify(res.preview)).toMatch(/People@TU|sent back/i);
  });
});
