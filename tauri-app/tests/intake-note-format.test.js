import test from 'node:test';
import assert from 'node:assert/strict';
import {
    formatIntakeSessionCopyText,
    formatIntakeSessionForTreatmentPlanImport
} from '../src/intake-note-format.js';

const promptFields = [
    { label: 'Presenting Problem', value: 'Persistent worry and sleep disruption.' },
    { label: 'Risk Assessment', value: 'Ct denied current suicidal ideation.' },
    { label: 'Other Important Information', value: '' }
];

test('Copy All formats an intake as plain note text with session details first and signature last', () => {
    const text = formatIntakeSessionCopyText({
        sessionInformation: 'Session Information:\nClient: Jane Doe\nDate of Service: 12/10/2026',
        promptFields,
        signature: 'Clinician / Credentials: Jane Smith, LCSW'
    });

    assert.equal(text, [
        'Session Information:\nClient: Jane Doe\nDate of Service: 12/10/2026',
        'Intake Session Prompts:\nPresenting Problem:\nPersistent worry and sleep disruption.\n\nRisk Assessment:\nCt denied current suicidal ideation.',
        'Clinician / Credentials: Jane Smith, LCSW'
    ].join('\n\n'));
    assert.doesNotMatch(text, /\*\*/);
});

test('Treatment Plan import includes intake prompts without session information or signature', () => {
    const text = formatIntakeSessionForTreatmentPlanImport(promptFields);

    assert.equal(text, 'Intake Session Prompts:\nPresenting Problem:\nPersistent worry and sleep disruption.\n\nRisk Assessment:\nCt denied current suicidal ideation.');
    assert.doesNotMatch(text, /Session Information|Clinician \/ Credentials|Jane Doe|Jane Smith/);
});

test('empty intake prompts produce no import text', () => {
    assert.equal(formatIntakeSessionForTreatmentPlanImport([]), '');
});

test('intake requires every session field, prompt, exam finding, frequency and signature before copying', async () => {
    const { getMissingIntakeNoteFields } = await import('../src/intake-note-format.js');
    const { SOAP_SESSION_INFORMATION_FIELDS } = await import('../src/soap-session-information.js');
    const { createNormalMentalStatusExam } = await import('../src/mental-status-exam.js');
    const sessionInformation = Object.fromEntries(SOAP_SESSION_INFORMATION_FIELDS.map(field => [field.key, 'Entered']));
    const complete = {
        sessionInformation, mentalStatusExam: createNormalMentalStatusExam(),
        promptFields: [{ label: 'Plan', value: 'Follow up.' }],
        recommendedFrequency: 'Weekly', signature: 'Clinician / Credentials: A, LCSW'
    };
    assert.deepEqual(getMissingIntakeNoteFields(complete), []);
    assert.deepEqual(getMissingIntakeNoteFields({
        ...complete, sessionInformation: { ...sessionInformation, psychotherapyStartTime: '' },
        mentalStatusExam: {}, promptFields: [{ label: 'Plan', value: ' ' }],
        recommendedFrequency: '', signature: ''
    }), ['Psychotherapy Start Time', 'Mental Status Exam', 'Plan', 'Recommended Session Frequency', 'Clinician / Credentials']);
});

test('intake copy places the exam after session information and frequency after the plan', async () => {
    const { createNormalMentalStatusExam } = await import('../src/mental-status-exam.js');
    const text = formatIntakeSessionCopyText({
        sessionInformation: 'Session Information:\nClient: Jane Doe',
        mentalStatusExam: createNormalMentalStatusExam(),
        promptFields: [{ label: 'Plan', value: 'Follow up.' }],
        recommendedFrequency: 'Weekly', signature: 'Clinician / Credentials: A, LCSW'
    });
    assert.ok(text.indexOf('Session Information:') < text.indexOf('Mental Status Exam:'));
    assert.ok(text.indexOf('Mental Status Exam:') < text.indexOf('Plan:'));
    assert.ok(text.indexOf('Plan:') < text.indexOf('Recommended Session Frequency: Weekly'));
    assert.ok(text.indexOf('Recommended Session Frequency:') < text.indexOf('Clinician / Credentials:'));
    const imported = formatIntakeSessionForTreatmentPlanImport([{ label: 'Plan', value: 'Follow up.' }], {
        mentalStatusExam: createNormalMentalStatusExam(), recommendedFrequency: 'Weekly'
    });
    assert.match(imported, /Mental Status Exam:/);
    assert.doesNotMatch(imported, /Session Information:|Clinician \/ Credentials:/);
});

for (const path of ['../index.html', '../src/index.html']) {
    test(`${path} shares the exam dialog and guards intake copy`, async () => {
        const html = await (await import('node:fs/promises')).readFile(new URL(path, import.meta.url), 'utf8');
        assert.match(html, /openMentalStatusExamModal\('intake'\)/);
        assert.match(html, /intake\.mentalStatusExam = exam/);
        assert.match(html, /copyIntakeSessionBtn\.disabled = missing\.length > 0/);
        assert.match(html, /const missing = getIntakeNoteMissingFields\(client, intakeSession\);\s*if \(missing.length\)/);
        assert.match(html, /intake\.recommendedSessionFrequency = frequency/);
    });
}
