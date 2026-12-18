import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getSoapAuditInterventionText, hasDocumentedSoapInterventions } from '../src/soap-audit-interventions.js';

test('audit recognizes either intervention section and retains both', () => {
    const purpose = '• Externalization - Explored fear of scrutiny.';
    assert.equal(hasDocumentedSoapInterventions({ interventionsAndPurpose: purpose }), true);
    assert.equal(hasDocumentedSoapInterventions({ interventions: 'Used Socratic questioning.' }), true);
    assert.equal(getSoapAuditInterventionText({ interventions: 'Used CBT today.', interventionsAndPurpose: purpose }), 'Used CBT today.\n' + purpose);
    assert.equal(hasDocumentedSoapInterventions({ interventions: 'No interventions identified.', interventionsAndPurpose: purpose }), true);
});
test('empty and placeholder sections do not satisfy the audit', () => {
    for (const value of ['', 'None', 'N/A', 'No interventions identified.', 'No interventions documented.']) {
        assert.equal(hasDocumentedSoapInterventions({ interventions: value, interventionsAndPurpose: value }), false);
    }
});
test('both app entry points use the shared audit helper', async () => {
    for (const path of ['../index.html', '../src/index.html']) {
        const html = await readFile(new URL(path, import.meta.url), 'utf8');
        assert.match(html, /i: getSoapAuditInterventionText\(soap\)/);
        assert.match(html, /pass: hasDocumentedSoapInterventions\(soap\)/);
    }
});
