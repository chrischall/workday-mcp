import { describe, it, expect } from 'vitest';
import {
  parseEvaluationLanding,
  parseEvaluationWizard,
  parseEvaluationSection,
  parseEvaluationBar,
} from '../src/parse-evaluation.js';
import {
  landingPage,
  wizardPage,
  summarySection,
  overallSection,
  plainSection,
  bpfPage,
  SECTION_URI,
  BPF_URI,
  START_URI,
} from './evaluation-fixtures.js';

describe('parseEvaluationLanding', () => {
  it('reads the employee, review period and the GET "Get Started" link', () => {
    expect(parseEvaluationLanding(landingPage('Pat Doe'))).toEqual({
      title: 'Manager Evaluation: 2026 Year-End Check In: Pat Doe',
      employee: 'Pat Doe',
      reviewPeriod: '06/01/2026 - 12/31/2026',
      startUri: START_URI,
    });
  });

  it('ignores a "Get Started" that is not a GET', () => {
    const page = landingPage();
    ((page.body as { children: unknown[] }).children[2] as { children: Array<{ httpMethod: string }> }).children[0]!.httpMethod = 'POST';
    expect(parseEvaluationLanding(page).startUri).toBeUndefined();
  });

  it('never echoes envelope secrets', () => {
    expect(JSON.stringify(parseEvaluationLanding(landingPage()))).not.toContain('SECRET');
  });
});

describe('parseEvaluationWizard', () => {
  it('lists every section with its GET-able uri and plain-text instructions, and the toolbar uri', () => {
    const w = parseEvaluationWizard(wizardPage('Pat Doe'));
    expect(w.employee).toBe('Pat Doe');
    expect(w.reviewPeriod).toBe('06/01/2026 - 12/31/2026');
    expect(w.sections.map((s) => s.label)).toEqual([
      'Review Feedback',
      'Goals',
      'TU Beliefs',
      'Overall Performance',
      'Development Plan',
    ]);
    expect(w.sections[1].uri).toBe(SECTION_URI.goals);
    expect(w.sections[3].instructions).toContain('December 4');
    expect(w.sections[3].instructions).toContain('January 12');
    expect(w.sections[3].instructions).not.toContain('<');
    expect(w.bpfUri).toBe(BPF_URI);
  });
});

describe('parseEvaluationSection — summary layout (Goals, TU Beliefs)', () => {
  it('reads the manager rating field, its options in Workday order, and the current value', () => {
    const s = parseEvaluationSection(summarySection('Goals', { manager: 'Performing' }));
    expect(s.title).toBe('Goals');
    expect(s.pageId).toBe('1300');
    expect(s.flowKey).toBe('e7s1');
    expect(s.saveForLater).toEqual({ id: '1299/wd:Employee_Review_Save_for_Later', checked: false });
    expect(s.manager?.rating).toEqual({
      fieldId: '1248',
      required: true,
      options: [
        { text: 'Leading', instanceId: '672$79' },
        { text: 'Performing', instanceId: '672$80' },
        { text: 'Inconsistently Performing', instanceId: '672$81' },
        { text: 'New to TU', instanceId: '672$82' },
      ],
      current: 'Performing',
    });
    expect(s.manager?.ratingDescription).toBe('Performing: described.');
  });

  it('reports an unrated section with no current value', () => {
    const s = parseEvaluationSection(summarySection('TU Beliefs'));
    expect(s.manager?.rating?.fieldId).toBe('484');
    expect(s.manager?.rating?.current).toBeUndefined();
  });

  it('reads the manager comment and the employee self-review as Markdown, never their field ids', () => {
    const s = parseEvaluationSection(
      summarySection('TU Beliefs', {
        managerComment: '<p>Strong <b>ownership</b>.</p>',
        employee: 'Leading',
        employeeComment: '<ul><li>I own it</li></ul>',
      })
    );
    expect(s.manager?.comment).toBe('Strong **ownership**.');
    expect(s.manager?.commentRequired).toBe(false);
    expect(s.employee).toEqual({ rating: 'Leading', comment: '- I own it' });
  });

  it('picks the editable manager rating, not the disabled employee one', () => {
    const s = parseEvaluationSection(summarySection('Goals', { employee: 'Leading' }));
    expect(s.manager?.rating?.fieldId).toBe('1248');
    expect(s.manager?.rating?.current).toBeUndefined();
  });
});

describe('parseEvaluationSection — Overall Performance layout', () => {
  it('takes the visible required Rating, skipping the hidden override dropdown', () => {
    const s = parseEvaluationSection(overallSection({ manager: 'Leading', employeeComment: '<p>I shipped.</p>' }));
    expect(s.pageId).toBe('334');
    expect(s.saveForLater?.id).toBe('333/wd:Employee_Review_Save_for_Later');
    expect(s.manager?.rating?.fieldId).toBe('313');
    expect(s.manager?.rating?.current).toBe('Leading');
    expect(s.employee).toEqual({ comment: 'I shipped.' });
  });

  it('reads Save for Later as checked once Workday reports it saved', () => {
    expect(parseEvaluationSection(overallSection({ saved: true })).saveForLater?.checked).toBe(true);
  });
});

describe('parseEvaluationSection — no rating', () => {
  it('returns no manager rating for a section without one', () => {
    const s = parseEvaluationSection(plainSection('Development Plan'));
    expect(s.title).toBe('Development Plan');
    expect(s.manager?.rating).toBeUndefined();
  });
});

describe('parseEvaluationSection — secrets', () => {
  it('returns the flow key for the write path but never the session token', () => {
    const out = JSON.stringify(parseEvaluationSection(overallSection({ manager: 'Leading' })));
    expect(out).not.toContain('SECRET');
  });
});

describe('parseEvaluationBar', () => {
  it('reads the business-process bar: page id, bar id, Submit and Save for Later', () => {
    expect(parseEvaluationBar(bpfPage())).toEqual({
      pageId: '849',
      flowKey: 'e9s1',
      barId: '837',
      submit: '934$20',
      save: '934$14',
    });
  });

  it('is undefined on a page with no Submit button', () => {
    expect(parseEvaluationBar(plainSection('Goals'))).toBeUndefined();
  });
});
