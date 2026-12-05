import { describe, it, expect } from 'vitest';
import { WorkdayClient, assertReadOnlyGraphql } from '../src/client.js';
import { minifiedResult } from '../src/mcp.js';
import { redactTree } from '../src/redact.js';
import { registerTaskTools } from '../src/tools/task.js';
import type { McpServer } from '@modelcontextprotocol/server';
import type {
  FetchInit,
  FetchResult,
  WorkdayTransport,
  BridgeStatus,
  BridgeProbeResult,
} from '../src/transport.js';

class RoutingTransport implements WorkdayTransport {
  calls: FetchInit[] = [];
  constructor(private routes: Record<string, unknown>) {}
  async start(): Promise<void> {}
  async close(): Promise<void> {}
  async fetch(init: FetchInit): Promise<FetchResult> {
    this.calls.push(init);
    const hit = this.routes[init.path];
    return {
      status: hit === undefined ? 404 : 200,
      body: hit === undefined ? 'not found' : JSON.stringify(hit),
      url: `https://wd5.myworkday.com${init.path}`,
    };
  }
  async runProbe(): Promise<BridgeProbeResult> {
    return {} as BridgeProbeResult;
  }
  status(): BridgeStatus {
    return {} as BridgeStatus;
  }
}

const APPS = '/acme/quickaccess/fetch.htmld?shouldFetchUpcApps=true';

function makeClient(routes: Record<string, unknown>) {
  const transport = new RoutingTransport(routes);
  return {
    client: new WorkdayClient({ transport, tenant: 'acme', host: 'wd5.myworkday.com' }),
    transport,
  };
}

// ── Important #1 ────────────────────────────────────────────────────────────
describe('workday_graphql redaction (review: response bypassed the redactor)', () => {
  it('redacts secrets in the GraphQL response, as three files already claim it does', async () => {
    const gqlPath = '/wday/pex/graphql/graphql?operation=Q';
    const { client } = makeClient({
      [APPS]: { widget: 'configuredApps', children: [] },
      [gqlPath]: {
        data: { inbox: [{ id: '1' }] },
        sessionSecureToken: 'SECRET-DO-NOT-LEAK',
        nested: { csrfToken: 'SECRET-DO-NOT-LEAK' },
      },
    });
    const out = (await client.graphql('query Q { inbox { id } }', {}, 'Q')) as Record<
      string,
      unknown
    >;
    expect(JSON.stringify(out)).not.toContain('SECRET-DO-NOT-LEAK');
    expect(out.sessionSecureToken).toBe('[redacted]');
    // real data still comes through
    expect(out.data).toEqual({ inbox: [{ id: '1' }] });
  });
});

describe('workday_graphql PII redaction by key name (fleet-audit#279)', () => {
  // A GraphQL response is plain field-keyed JSON — no sibling `label`, no grid
  // `columns` — so only a KEY-name rule can catch government/financial PII.
  it('redacts PII-named fields in a GraphQL-shaped response', async () => {
    const gqlPath = '/wday/pex/graphql/graphql?operation=W';
    const { client } = makeClient({
      [APPS]: { widget: 'configuredApps', children: [] },
      [gqlPath]: {
        data: {
          worker: {
            name: 'Jane Doe',
            ssn: '123-45-6789',
            socialSecurityNumber: '123-45-6789',
            nationalIdentifier: 'AB123456C',
            nationalId: 'AB123456C',
            nationalIdType: 'NINO',
            taxId: '98-7654321',
            passportNumber: 'X1234567',
            driversLicenseNumber: 'D1234567',
            nin: 'AB123456C',
            paymentElections: [
              {
                bankName: 'First Bank',
                accountType: 'Checking',
                bankAccountNumber: '000123456789',
                accountNumber: '000123456789',
                routingNumber: '021000021',
                iban: 'GB33BUKB20201555555555',
              },
            ],
          },
        },
      },
    });
    const out = (await client.graphql('query W { worker { name } }', {}, 'W')) as any;
    const json = JSON.stringify(out);
    for (const secret of [
      '123-45-6789',
      'AB123456C',
      '98-7654321',
      'X1234567',
      'D1234567',
      '000123456789',
      '021000021',
      'GB33BUKB20201555555555',
    ]) {
      expect(json).not.toContain(secret);
    }
    const w = out.data.worker;
    expect(w.ssn).toBe('[redacted]');
    expect(w.nationalIdentifier).toBe('[redacted]');
    expect(w.paymentElections[0].routingNumber).toBe('[redacted]');
    // benign siblings survive — over-redaction would gut the tool
    expect(w.name).toBe('Jane Doe');
    expect(w.nationalIdType).toBe('NINO');
    expect(w.paymentElections[0].bankName).toBe('First Bank');
    expect(w.paymentElections[0].accountType).toBe('Checking');
  });
});

// ── Important #2 ────────────────────────────────────────────────────────────
describe('read-only guard (review: `#` inside a string blanked the rest of the line)', () => {
  it('refuses a mutation hidden behind a `#` inside a string literal', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f(a: "#") } mutation Evil { deleteEverything }')
    ).toThrow(/read-only/i);
  });

  it('refuses a mutation after a block-string containing a hash', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f(a: """#""") } mutation Evil { x }')
    ).toThrow(/read-only/i);
  });

  it('still allows a genuine query whose string contains a hash', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: "#tag") }')).not.toThrow();
  });

  it('still ignores a real comment mentioning mutation', () => {
    expect(() => assertReadOnlyGraphql('# this is not a mutation\nquery Q { f }')).not.toThrow();
  });

  it('still rejects a plain mutation and allows a field named mutationLog', () => {
    expect(() => assertReadOnlyGraphql('mutation M { x }')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('query Q { mutationLog { id } }')).not.toThrow();
  });
});

// ── Nit: grid-cell PII ──────────────────────────────────────────────────────
describe('redactTree grid columns (review: PII columns reached workday_fetch raw)', () => {
  it('redacts cells whose COLUMN LABEL names PII, not just sibling-label widgets', () => {
    const grid = {
      widget: 'grid',
      label: 'Team',
      columns: [
        { widget: 'column', columnId: '1.1', label: 'Worker' },
        { widget: 'column', columnId: '1.2', label: 'Social Security Number' },
        { widget: 'column', columnId: '1.3', label: 'Bank Account Number' },
      ],
      rows: [
        {
          widget: 'row',
          cellsMap: {
            '1.1': { widget: 'text', value: 'Sam Report' },
            '1.2': { widget: 'text', value: '123-45-6789' },
            '1.3': { widget: 'text', value: '000123456' },
          },
        },
      ],
    };
    const out = JSON.stringify(redactTree(grid));
    expect(out).not.toContain('123-45-6789');
    expect(out).not.toContain('000123456');
    expect(out).toContain('Sam Report'); // ordinary columns survive
  });
});

// ── Nit: openApp double fetch ───────────────────────────────────────────────
describe('openApp app-menu fetches (review: listed alternatives with a second fetch)', () => {
  it('fetches the app menu only once, even on the no-match error path', async () => {
    const { client, transport } = makeClient({
      [APPS]: {
        widget: 'configuredApps',
        children: [{ widget: 'configuredAppsItem', label: 'Directory', taskIid: '1$1' }],
      },
    });
    await expect(client.openApp('nonexistent app')).rejects.toThrow(/Directory/);
    expect(transport.calls.filter((c) => c.path === APPS)).toHaveLength(1);
  });
});

// ── Nit: get_task expand/depth/maxCards coherence ───────────────────────────
describe('workday_get_task expand semantics (review: maxCards alone was ignored)', () => {
  /** Capture the registered handler so the tool's own branching is exercised. */
  function taskHandler(client: WorkdayClient) {
    let handler!: (args: Record<string, unknown>) => Promise<unknown>;
    const server = {
      registerTool: (_n: string, _c: unknown, h: typeof handler) => {
        handler = h;
      },
    } as unknown as McpServer;
    registerTaskTools(server, client);
    return handler;
  }

  const page = { widget: 'root', title: 'Hub', body: { children: [] } };

  it('crawls when only maxCards is supplied', async () => {
    const withChild = {
      widget: 'root',
      body: { children: [{ widget: 'card', uri: '/acme/card/all/c1/tok.htmld' }] },
    };
    const { client, transport } = makeClient({
      '/acme/task/1$1.htmld': withChild,
      '/acme/card/all/c1/tok.htmld': page,
    });
    await taskHandler(client)({ path: '1$1', maxCards: 5 });
    expect(transport.calls.map((c) => c.path)).toContain('/acme/card/all/c1/tok.htmld');
  });

  it('does NOT crawl when expand is explicitly false, even with depth set', async () => {
    const withChild = {
      widget: 'root',
      title: 'Hub',
      body: { children: [{ widget: 'card', uri: '/acme/card/all/c1/tok.htmld' }] },
    };
    const { client, transport } = makeClient({
      '/acme/task/1$1.htmld': withChild,
      '/acme/card/all/c1/tok.htmld': page,
    });
    await taskHandler(client)({ path: '1$1', expand: false, depth: 2 });
    expect(transport.calls.map((c) => c.path)).toEqual(['/acme/task/1$1.htmld']);
  });

  it('still crawls when expand is true', async () => {
    const withChild = {
      widget: 'root',
      body: { children: [{ widget: 'card', uri: '/acme/card/all/c1/tok.htmld' }] },
    };
    const { client, transport } = makeClient({
      '/acme/task/1$1.htmld': withChild,
      '/acme/card/all/c1/tok.htmld': page,
    });
    await taskHandler(client)({ path: '1$1', expand: true });
    expect(transport.calls.map((c) => c.path)).toContain('/acme/card/all/c1/tok.htmld');
  });
});

// ── Round 2: important — guard evasion via `"""` inside a `#` comment ───────
describe('read-only guard, round 2 (review: ordering hole merely moved)', () => {
  // Stripping strings BEFORE comments let a `"""` opened inside a comment run
  // to a `"""` in a LATER comment, blanking the `mutation` between them — while
  // a real GraphQL lexer sees two comments and a live write operation.
  it('refuses a mutation fenced by `"""` sequences that live inside comments', () => {
    expect(() =>
      assertReadOnlyGraphql('# """\nmutation Evil { deleteEverything }\n# """')
    ).toThrow(/read-only/i);
  });

  it('refuses a mutation between a commented `"""` and a real block string', () => {
    expect(() =>
      assertReadOnlyGraphql('# """\nmutation Evil { x }\nquery Q { f(a: """ok""") }')
    ).toThrow(/read-only/i);
  });

  it('refuses a mutation after a single quote opened inside a comment', () => {
    expect(() =>
      assertReadOnlyGraphql('# "\nmutation Evil { x }\nquery Q { f(a: "s") }')
    ).toThrow(/read-only/i);
  });

  it('fails CLOSED on an unterminated string rather than blanking the rest', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: ") } mutation Evil { x }')).toThrow(
      /read-only/i
    );
  });

  it('still allows legitimate documents that mix comments, strings and hashes', () => {
    expect(() =>
      assertReadOnlyGraphql('# a comment about mutation\nquery Q { f(a: "#tag", b: """m""") }')
    ).not.toThrow();
    expect(() => assertReadOnlyGraphql('query Q { mutationLog { id } }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('{ f }')).not.toThrow();
  });
});

// ── Round 2: nit — nested grid column scoping ──────────────────────────────
describe('redactTree nested grids (review: inherited column ids leaked across grids)', () => {
  it('lets an inner grid with its own columns shadow an outer grid PII column id', () => {
    const outer = {
      widget: 'grid',
      columns: [{ widget: 'column', columnId: '1.1', label: 'Social Security Number' }],
      rows: [
        { widget: 'row', cellsMap: { '1.1': { widget: 'text', value: '123-45-6789' } } },
      ],
      nested: {
        widget: 'grid',
        // SAME column id, but here it is an innocuous column
        columns: [{ widget: 'column', columnId: '1.1', label: 'Worker' }],
        rows: [{ widget: 'row', cellsMap: { '1.1': { widget: 'text', value: 'Sam Report' } } }],
      },
    };
    const out = JSON.stringify(redactTree(outer));
    expect(out).not.toContain('123-45-6789'); // outer PII column still redacted
    expect(out).toContain('Sam Report'); // inner grid must NOT inherit the outer scope
  });
});

// ── Round 2: fail closed on documents that cannot be lexed ─────────────────
describe('read-only guard, malformed documents (found by differential fuzzing)', () => {
  // An unterminated `"""` makes any scanner disagree with a real lexer about
  // where a `mutation` lives. Workday would reject the document as a syntax
  // error anyway, but the guard must not depend on that.
  it('refuses a document with an unterminated block string', () => {
    expect(() => assertReadOnlyGraphql('""" # mutation Evil { x }\n) )')).toThrow(
      /unterminated string/i
    );
  });

  it('refuses a document with an unterminated quoted string', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: "oops) }')).toThrow(/unterminated string/i);
  });

  it('still accepts well-formed strings, escapes and block strings', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: "a\\"b", c: """x""") }')).not.toThrow();
  });
});

describe('read-only guard — cases found by differential fuzzing vs graphql@17', () => {
  // Under a regex alternation the leading `"""` re-paired as `""` + `" # "`,
  // leaving no stray quote, so the malformed document looked clean and the
  // `mutation` was swallowed by what then read as a comment.
  it('refuses an unterminated `"""` whose quotes re-pair under a naive reading', () => {
    expect(() =>
      assertReadOnlyGraphql('""" # "\n# mutation Evil { x } )\n"s"  \n# "')
    ).toThrow(/unterminated string/i);
  });

  it('refuses a mutation hidden between block-string fences opened in comments', () => {
    expect(() =>
      assertReadOnlyGraphql('# """\nmutation Evil { x }\n# """\nquery Q { f }')
    ).toThrow(/read-only/i);
  });

  it('allows a block string that merely CONTAINS the word mutation', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f(a: """mutation Evil { x }""") }')
    ).not.toThrow();
  });
});

// ── Round 3 ────────────────────────────────────────────────────────────────
describe('read-only guard, round 3 (review: commas are IGNORED tokens in GraphQL)', () => {
  // A comma is whitespace as far as GraphQL is concerned, so it may legally sit
  // between two top-level definitions — but the keyword scan only accepted
  // whitespace, `)` or `}` before the keyword.
  it('refuses a comma-separated mutation definition', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f },mutation Evil { deleteEverything }')
    ).toThrow(/read-only/i);
  });

  it('refuses a comma-separated subscription, and one behind several commas', () => {
    expect(() => assertReadOnlyGraphql('query Q { f },subscription S { y }')).toThrow(
      /read-only/i
    );
    expect(() => assertReadOnlyGraphql('query Q { f },,,mutation Evil { x }')).toThrow(
      /read-only/i
    );
  });

  it('still does not fire on identifiers that merely end in the keyword', () => {
    expect(() => assertReadOnlyGraphql('query Q { mutationLog { id } }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('query Q { myMutation { id } }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('query Q($mutation: String) { f(a: $mutation) }')).not.toThrow();
  });
});

describe('lexGraphql block-string escapes (review: false positive on \\""")', () => {
  // An ODD number of escaped triple-quotes is what exposes it: the lexer takes
  // the escaped `"""` as the terminator, then re-opens on the real one and runs
  // off the end, rejecting a perfectly valid read query.
  it('accepts a read query whose block string contains an escaped triple quote', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: """a \\"""b""") }')).not.toThrow();
  });

  it('still refuses a mutation that follows such a block string', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f(a: """a \\"""b""") } mutation Evil { y }')
    ).toThrow(/read-only/i);
  });

  it('still reports a genuinely unterminated block string', () => {
    expect(() => assertReadOnlyGraphql('query Q { f(a: """never closed) }')).toThrow(
      /unterminated string/i
    );
  });
});

// ── Round 4: stop pattern-matching, check TOKEN POSITION ───────────────────
describe('read-only guard, round 4 (review: trailing lookahead was also a whitelist)', () => {
  it('refuses a mutation whose name is separated by a comma', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { f } mutation,Evil { deleteEverything }')
    ).toThrow(/read-only/i);
  });

  it('refuses commas on BOTH sides of the keyword, and a bare one', () => {
    expect(() => assertReadOnlyGraphql('query Q { f },mutation,Evil { x }')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('mutation,Evil{x}')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('mutation\t,\n Evil { x }')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('query Q { f } subscription,S { y }')).toThrow(
      /read-only/i
    );
  });

  // The nit: fields live at brace depth >= 1, where no operation can begin.
  it('ALLOWS a read query with a field legally named mutation or subscription', () => {
    expect(() => assertReadOnlyGraphql('query Q { mutation { id } }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('query Q { subscription(first: 1) { id } }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('{ mutation { id } }')).not.toThrow();
  });

  it('ALLOWS an operation or fragment merely NAMED mutation', () => {
    expect(() => assertReadOnlyGraphql('query mutation { f }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('fragment Mutation on T { a } query Q { ...Mutation }')).not.toThrow();
    // NB: `type Mutation { … }` was allowed until SDL documents were refused
    // wholesale — see the SDL suite below for why that changed.
  });

  it('still refuses every genuine write, including after a fragment', () => {
    expect(() => assertReadOnlyGraphql('mutation Evil { x }')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('mutation{x}')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('subscription S { y }')).toThrow(/read-only/i);
    expect(() => assertReadOnlyGraphql('fragment F on T { a } mutation M { x }')).toThrow(
      /read-only/i
    );
    expect(() => assertReadOnlyGraphql('query Q($a: Int = 1) { f } mutation M { x }')).toThrow(
      /read-only/i
    );
  });
});

// ── Round 4 nit: SDL definitions have no top-level `}` boundary ────────────
describe('read-only guard, SDL definitions (review: boundary rule assumed a `}`)', () => {
  // `scalar`, `union`, `directive` and `extend` definitions can end WITHOUT a
  // top-level `}`, so the definition tracker never re-armed and a following
  // `mutation` went unseen. Confirmed against graphql@17: all five parse as
  // genuine write documents.
  it('refuses a mutation hidden after a braceless SDL definition', () => {
    for (const doc of [
      'scalar Foo mutation Evil { deleteEverything }',
      'union U = A | B mutation Evil { x }',
      'directive @d on FIELD mutation Evil { x }',
      'extend type T @dir mutation Evil { x }',
      'scalar Foo subscription S { y }',
    ]) {
      expect(() => assertReadOnlyGraphql(doc)).toThrow(/read-only|could not verify/i);
    }
  });

  // Workday executes queries, not schema definitions, so refusing a document
  // whose boundaries cannot be tracked costs nothing real and keeps the guard
  // fail-closed rather than guessing.
  it('refuses a type-system document outright as unverifiable', () => {
    expect(() => assertReadOnlyGraphql('type Mutation { f: String }')).toThrow(
      /type-system|could not verify/i
    );
    expect(() => assertReadOnlyGraphql('scalar Foo')).toThrow(/type-system|could not verify/i);
  });

  it('still allows ordinary executable documents', () => {
    expect(() => assertReadOnlyGraphql('query Q { f }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('{ f }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('fragment F on T { a } query Q { ...F }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('query mutation { f }')).not.toThrow();
    expect(() => assertReadOnlyGraphql('query Q { mutation { id } }')).not.toThrow();
  });
});

// ── PR #79 nit: the renamed export's docblock still described the old one ──
describe('minifiedResult (review: docblock still claimed JSON.stringify(data, null, 2))', () => {
  // `textResult` pretty-printed; `minifiedResult` does not. The rename WAS the
  // behaviour change, and src/mcp.ts documented the behaviour it replaced — so
  // the only reading of that file said the opposite of what the code does.
  // Pinned here so the corrected docblock is enforceable rather than just
  // re-worded.
  it('emits no formatting whitespace', () => {
    const text = (minifiedResult({ a: 1, b: [2, 3], c: { d: 4 } }).content[0] as { text: string }).text;
    expect(text).toBe('{"a":1,"b":[2,3],"c":{"d":4}}');
    expect(text.split('\n')).toHaveLength(1);
  });

  it('leaves whitespace INSIDE a value byte-for-byte alone', () => {
    // The distinction the docblock now draws: formatting whitespace carries no
    // information, whitespace in a value is content. A minifier over the
    // serialised text would destroy the second while removing the first.
    const value = 'Line one.\n\n  Indented.   ';
    const text = (minifiedResult({ value }).content[0] as { text: string }).text;
    expect(JSON.parse(text).value).toBe(value);
  });
});

describe('workday_graphql PII redaction cannot be bypassed by aliases (fleet-audit#279)', () => {
  // Key-name redaction matches the RESPONSE key, and a GraphQL alias renames
  // it: `a: nationalIdentifier` comes back as `{ a: ... }`. So an aliased
  // selection of a PII- or secret-named field is refused up front.
  it('refuses an aliased PII field', () => {
    expect(() =>
      assertReadOnlyGraphql('query { worker { a: nationalIdentifier b: bankAccountNumber } }')
    ).toThrow(/alias/i);
    expect(() => assertReadOnlyGraphql('{ worker { x , : , ssn } }')).toThrow(/alias/i);
    expect(() => assertReadOnlyGraphql('{ me { t: sessionSecureToken } }')).toThrow(/alias/i);
    expect(() =>
      assertReadOnlyGraphql('query { w: worker { ids: nationalIds { v: value } } }')
    ).toThrow(/alias/i);
  });

  it('refuses an aliased identity-document collection (fleet-audit#1140)', () => {
    expect(() =>
      assertReadOnlyGraphql('{ worker { dl: driversLicenses { number } } }')
    ).toThrow(/alias/i);
    expect(() =>
      assertReadOnlyGraphql('{ worker { ids: identifications { n: idNumber } } }')
    ).toThrow(/alias/i);
    expect(() => assertReadOnlyGraphql('{ worker { v: visas { documentNumber } } }')).toThrow(
      /alias/i
    );
  });

  it('allows aliases of benign fields and colons in arguments', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q($id: ID! = "x") { w: worker(id: $id, ssn: "no") { n: name } }')
    ).not.toThrow();
    expect(() => assertReadOnlyGraphql('{ worker { ssn nationalIdType } }')).not.toThrow();
  });

  it('refuses before any request is sent', async () => {
    const { client, transport } = makeClient({
      [APPS]: { widget: 'configuredApps', children: [] },
    });
    await expect(
      client.graphql('query { worker { a: nationalIdentifier } }', {})
    ).rejects.toThrow(/alias/i);
    expect(transport.calls.filter((c) => c.path.includes('graphql'))).toEqual([]);
  });
});

// fleet-audit#1351: the operation-kind check now rides mcp-utils'
// isReadOnlyGraphqlDocument/graphqlOperationKinds, which also fail closed on
// a document they cannot parse — the hand-rolled scanner passed those through.
describe('assertReadOnlyGraphql on the shared operation-kind check', () => {
  it('refuses a document with unbalanced braces rather than guess', () => {
    expect(() => assertReadOnlyGraphql('query Q { f')).toThrow(/could not verify/i);
  });

  it('refuses a fragment-only document (nothing in it would execute)', () => {
    expect(() => assertReadOnlyGraphql('fragment F on T { a }')).toThrow(/could not verify/i);
  });

  it('refuses an empty or comment-only document', () => {
    expect(() => assertReadOnlyGraphql('')).toThrow(/could not verify/i);
    expect(() => assertReadOnlyGraphql('# just a comment')).toThrow(/could not verify/i);
  });

  it('still names the write keyword, case-insensitively, as before', () => {
    expect(() => assertReadOnlyGraphql('Mutation M { x }')).toThrow(/read-only.*`mutation`/i);
  });
});

describe('read-only guard reads documents with the shared inspector (fleet-audit#1231)', () => {
  // Aliases are listed by mcp-utils' inspectGraphqlDocument. A document it
  // cannot read has no alias list to check, so it is refused even where the
  // operation-kind check alone would pass it.
  it('refuses a read the inspector cannot read', () => {
    expect(() => assertReadOnlyGraphql('query Q { }')).toThrow(/could not verify.*empty selection set/i);
    const deep = `query Q ${'{ a '.repeat(70)}${'}'.repeat(70)}`;
    expect(() => assertReadOnlyGraphql(deep)).toThrow(/could not verify.*nested too deeply/i);
  });

  it('still finds an aliased PII field inside a fragment', () => {
    expect(() =>
      assertReadOnlyGraphql('query Q { worker { ...W } } fragment W on Worker { n: nationalIdentifier }')
    ).toThrow(/alias the sensitive field `nationalIdentifier`/);
  });
});
