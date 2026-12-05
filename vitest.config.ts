import { defineFleetConfig } from '@chrischall/mcp-utils/test/vitest';

// The fleet preset: vitest's default excludes plus `.claude/**` (agent
// worktrees). This repo enforces no coverage thresholds; the reporters are its own.
export default defineFleetConfig({
  test: { coverage: { provider: 'v8', reporter: ['text', 'html'] } },
});
