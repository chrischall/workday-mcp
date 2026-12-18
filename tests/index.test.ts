import { describe, it, expect } from 'vitest';
import { listRegisteredTools } from '@chrischall/mcp-utils/test';
import { REGISTRARS } from './registered-tools.js';

describe('tool registration', () => {
  it('registers the expected tool roster, in order', async () => {
    expect((await listRegisteredTools(REGISTRARS)).map((t) => t.name)).toEqual([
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
      'workday_get_team',
      'workday_get_reviews',
      'workday_get_feedback',
      'workday_get_feedback_status',
      'workday_get_request_form',
      'workday_get_team_snapshot',
      'workday_get_inbox',
      'workday_get_my_requests',
      'workday_get_request',
      'workday_update_request',
      'workday_get_benefits',
      'workday_get_benefit_enrollment',
      'workday_update_benefit_enrollment',
      'workday_run_report',
      'workday_get_dashboard',
      'workday_give_feedback',
      'workday_request_feedback',
      'workday_get_manager_evaluation',
      'workday_update_manager_evaluation',
      'workday_get_absence_request',
      'workday_review_absence_request',
    ]);
  });
});
