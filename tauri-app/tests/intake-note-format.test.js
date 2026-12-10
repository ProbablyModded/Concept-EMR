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
