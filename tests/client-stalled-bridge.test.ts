import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FetchproxyTimeoutError } from '@chrischall/mcp-utils/fetchproxy';
import { WorkdayClient } from '../src/client.js';
import type { BridgeProbeResult, BridgeStatus, FetchInit, FetchResult, WorkdayTransport } from '../src/transport.js';

// Seen live (2026-12-29): the bridge stalled for minutes and every read waited
// out fetchproxy's 30 s timeout and its one retry, ~62 s each. After two
// timeouts in a row a GET now waits 10 s and says which hop to look at.

const FULL_MS = 62_000;

class StallingTransport implements WorkdayTransport {
  calls: FetchInit[] = [];
  mode: 'ok' | 'stalled' | 'slow' | 'no-tab' = 'ok';
  role: 'host' | 'peer' = 'peer';
  async start(): Promise<void> {}
  async close(): Promise<void> {}
  async fetch(init: FetchInit): Promise<FetchResult> {
    this.calls.push(init);
    const url = `https://wd5.myworkday.com${init.path}`;
    if (this.mode === 'no-tab') throw new Error('no tab matching https://wd5.myworkday.com/');
    if (this.mode === 'stalled') {
      await new Promise((r) => setTimeout(r, FULL_MS));
      throw new FetchproxyTimeoutError({ url, timeoutMs: 30_000, retryAttempted: true });
    }
    if (this.mode === 'slow') await new Promise((r) => setTimeout(r, 15_000));
    return { status: 200, body: '{"widget":"root"}', url };
  }
  async runProbe(): Promise<BridgeProbeResult> {
    return {} as BridgeProbeResult;
  }
  status(): BridgeStatus {
    return { role: this.role } as BridgeStatus;
  }
}

let t: StallingTransport;
let c: WorkdayClient;
const get = () => c.fetchJson('/acme/task/1$1.htmld');

/** Settle a call under fake timers: its error (or null) and how long it took. */
async function run(call: () => Promise<unknown>): Promise<{ error: Error | null; ms: number }> {
  const start = Date.now();
  let ms = 0;
  const settled = call().then(
    () => { ms = Date.now() - start; return null; },
    (e: Error) => { ms = Date.now() - start; return e; },
  );
  await vi.advanceTimersByTimeAsync(FULL_MS + 1_000);
  return { error: await settled, ms };
}

beforeEach(async () => {
  vi.useFakeTimers();
  t = new StallingTransport();
  c = new WorkdayClient({ transport: t, tenant: 'acme', host: 'wd5.myworkday.com' });
  await get(); // the bridge has answered once
  t.mode = 'stalled';
});
afterEach(() => vi.useRealTimers());

describe('a stalled bridge fails fast', () => {
  it('gives the first two timeouts their full wait, then about 10 s', async () => {
    expect((await run(get)).ms).toBe(FULL_MS);
    expect((await run(get)).ms).toBe(FULL_MS);
    expect((await run(get)).ms).toBe(10_000);
    expect((await run(get)).ms).toBe(10_000);
  });

  it('names the role and the next step, as a timeout the healthcheck still recognises', async () => {
    await run(get);
    await run(get);
    const asPeer = (await run(get)).error!;
    expect(asPeer).toBeInstanceOf(FetchproxyTimeoutError);
    expect(asPeer.message).toMatch(/role: peer/);
    expect(asPeer.message).toMatch(/another MCP process/);
    expect(asPeer.message).toMatch(/workday_healthcheck/);
    t.role = 'host';
    const asHost = (await run(get)).error!;
    expect(asHost.message).toMatch(/role: host/);
    expect(asHost.message).toMatch(/Workday tab/);
    expect(asHost.message).not.toMatch(/another MCP process/);
  });

  it('goes back to the full wait after one success', async () => {
    await run(get);
    await run(get);
    t.mode = 'ok';
    expect((await run(get)).error).toBeNull();
    t.mode = 'stalled';
    expect((await run(get)).ms).toBe(FULL_MS);
  });

  it('counts an answer that arrives after the short wait as a success', async () => {
    await run(get);
    await run(get);
    t.mode = 'slow'; // 15 s: past the short wait, but the bridge is back
    expect((await run(get)).ms).toBe(10_000);
    expect((await run(get)).error).toBeNull();
  });

  it('never cuts a POST short or sends it twice', async () => {
    await run(get);
    await run(get);
    const before = t.calls.length;
    const post = await run(() => c.postJson('/acme/x', {}));
    expect(post.ms).toBe(FULL_MS);
    expect(t.calls).toHaveLength(before + 1);
  });

  it('does not count another error as a timeout', async () => {
    await run(get);
    t.mode = 'no-tab';
    expect((await run(get)).error!.message).toMatch(/no tab matching/);
    t.mode = 'stalled';
    expect((await run(get)).ms).toBe(FULL_MS);
  });
});
