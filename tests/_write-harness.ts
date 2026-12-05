// The write tools' test harness: a real in-memory MCP server (the mcp-utils
// /test kit's createTestHarness) over a stub-transport WorkdayClient whose
// plan/apply methods each test spies on. The harness client cannot be
// prompted, so every write takes the two-phase confirm-token flow
// (confirmPreview / callConfirmed from the same kit).
import { onTestFinished } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/server';
import { createTestHarness, textOf, type TestHarness } from '@chrischall/mcp-utils/test';
import { WorkdayClient } from '../src/client.js';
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

export interface WriteHarness {
  client: WorkdayClient;
  h: TestHarness;
  /** Call a tool; its first text block, raw. */
  text(name: string, args?: Record<string, unknown>): Promise<string>;
  /** Call a tool; its text parsed as JSON. */
  json(name: string, args?: Record<string, unknown>): Promise<any>;
  /** A served tool's annotations, off tools/list. */
  annotations(name: string): Promise<Record<string, unknown> | undefined>;
  /** A served tool's description, off tools/list. */
  description(name: string): Promise<string | undefined>;
}

export async function writeHarness(register: (server: McpServer, client: WorkdayClient) => void): Promise<WriteHarness> {
  const client = new WorkdayClient({ transport: new StubTransport(), tenant: 'acme', host: 'wd5.myworkday.com' });
  const h = await createTestHarness((s) => register(s, client));
  onTestFinished(() => h.close());
  const text = async (name: string, args: Record<string, unknown> = {}) => textOf(await h.callTool(name, args));
  return {
    client,
    h,
    text,
    json: async (name, args) => JSON.parse(await text(name, args)),
    annotations: async (name) =>
      (await h.client.listTools()).tools.find((t) => t.name === name)?.annotations as Record<string, unknown> | undefined,
    description: async (name) => (await h.client.listTools()).tools.find((t) => t.name === name)?.description,
  };
}
