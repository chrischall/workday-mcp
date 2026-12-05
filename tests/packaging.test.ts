// Publish-time invariants (the mcp-utils /test kit): package.json files/bin,
// .claude-plugin/plugin.json `mcpServers` (never `mcp`), .mcp.json launching
// `npx -y workday-mcp` (a git-source plugin install never builds dist/),
// server.json, the manifest schema; release-please's version-bearing files;
// and manifest.json#tools against the served roster (and the README's).
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkManifestRoster, checkPackaging, checkReleaseFiles, listRegisteredTools } from '@chrischall/mcp-utils/test';
import { REGISTRARS } from './registered-tools.js';

const root = join(import.meta.dirname, '..');

describe('packaging', () => {
  it('meets the fleet publish invariants', () => {
    expect(checkPackaging({ root })).toEqual([]);
  });

  it('registers every version-bearing file with release-please', () => {
    expect(checkReleaseFiles({ root, versionFiles: ['src/version.ts'] })).toEqual([]);
  });

  it('manifest.json and the README advertise exactly the served tools', async () => {
    const registered = await listRegisteredTools(REGISTRARS);
    expect(checkManifestRoster({ root, registered, readme: true, prefix: 'workday' })).toEqual([]);
  });
});
