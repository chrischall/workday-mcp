// Boot smoke test (the fleet /test kit): the bundle — the npm bin and the
// `.mcpb` entry — must boot both with node_modules and copied alone into a
// temp dir without them, and answer tools/list. Runs WITHOUT WORKDAY_TENANT
// (deferred-config-error pattern) and on an isolated WS port so it can't peer
// with the developer's live fetchproxy bridges on 37149.
import { join } from 'node:path';
import { defineServerBootSuite } from '@chrischall/mcp-utils/test';

defineServerBootSuite({
  root: join(import.meta.dirname, '..'),
  bin: 'dist/bundle.js',
  minTools: 10,
  mustInclude: [
    'workday_healthcheck',
    'workday_get_apps',
    'workday_open_app',
    'workday_get_task',
    'workday_get_org_chart',
    'workday_get_worker',
    'workday_get_worker_task',
    'workday_get_my_profile',
    'workday_fetch',
    'workday_graphql',
  ],
  blankEnv: ['WORKDAY_TENANT'],
  env: { WORKDAY_WS_PORT: '41777' },
});
