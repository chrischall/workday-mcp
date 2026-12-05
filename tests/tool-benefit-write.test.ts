import { describe, it, expect, vi } from 'vitest';
import { confirmPreview } from '@chrischall/mcp-utils/test';
import { registerBenefitTools } from '../src/tools/benefits.js';
import { writeHarness } from './_write-harness.js';

const NAME = 'workday_update_benefit_enrollment';
const harness = () => writeHarness(registerBenefitTools);

const plan = (revision = 'rev-1') => ({
  event: 'Open Enrollment Change: Pat Doe on 01/01/2027',
  inboxUri: '/acme/inst/2363$1/rel-task/2997$1195.htmld',
  startUri: '/acme/inst/2363$1/rel-task/2997$15223',
  action: 'submit' as const,
  steps: [{ planType: 'USA Dependent Care FSA', uri: '/acme/inst/8085$5/rel-task/2997$15286', waive: true }],
  preview: {
    event: 'Open Enrollment Change: Pat Doe on 01/01/2027',
    deadline: '11/08/2026',
    action: 'submit' as const,
    changes: [{ planType: 'USA Dependent Care FSA', from: 'Acme FSA Co', to: 'Waived' }],
  },
  revision,
});
const result = { event: plan().event, action: 'submit' as const, changes: plan().preview.changes, verified: true, verification: 'submitted' };
const ARGS = { changes: [{ planType: 'dependent care', waive: true }], action: 'submit' };

describe('workday_update_benefit_enrollment — confirm-token gated', () => {
  it('is a declared, non-destructive write', async () => {
    expect(await (await harness()).annotations(NAME)).toMatchObject({ readOnlyHint: false, destructiveHint: false });
  });

  it('phase 1 returns a preview (with the signature warning on submit) and a token, and writes NOTHING', async () => {
    const { client, h } = await harness();
    vi.spyOn(client, 'planBenefitUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyBenefitUpdate');
    const res = await confirmPreview(h, NAME, ARGS);
    expect(JSON.stringify(res.preview)).toContain('Waived');
    expect(JSON.stringify(res)).toMatch(/electronic signature/i);
    expect(apply).not.toHaveBeenCalled();
  });

  it('phase 2 with the token writes exactly once, and a token cannot be spent twice', async () => {
    const { client, h, json, text } = await harness();
    vi.spyOn(client, 'planBenefitUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyBenefitUpdate').mockResolvedValue(result);
    const { confirmToken } = await confirmPreview(h, NAME, ARGS);
    const res = await json(NAME, { ...ARGS, confirmToken });
    await text(NAME, { ...ARGS, confirmToken });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(res)).toContain('"verified":true');
  });

  it('refuses a token minted for a different state of the enrollment', async () => {
    const { client, h, text } = await harness();
    const planSpy = vi.spyOn(client, 'planBenefitUpdate').mockResolvedValue(plan('rev-1'));
    const apply = vi.spyOn(client, 'applyBenefitUpdate');
    const { confirmToken } = await confirmPreview(h, NAME, ARGS);
    planSpy.mockResolvedValue(plan('rev-2')); // elections changed in the browser in between
    const res = await text(NAME, { ...ARGS, confirmToken });
    expect(apply).not.toHaveBeenCalled();
    expect(res).toMatch(/DRAFT_CHANGED|changed/i);
  });

  it('refuses a token minted for other changes or another action', async () => {
    const { client, h, text } = await harness();
    vi.spyOn(client, 'planBenefitUpdate').mockResolvedValue(plan());
    const apply = vi.spyOn(client, 'applyBenefitUpdate');
    const { confirmToken } = await confirmPreview(h, NAME, ARGS);
    await text(NAME, { ...ARGS, changes: [{ planType: 'medical', waive: true }], confirmToken });
    await text(NAME, { ...ARGS, action: 'save', confirmToken });
    expect(apply).not.toHaveBeenCalled();
  });
});
