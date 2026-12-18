import test from 'node:test';
import assert from 'node:assert/strict';
import { getSupportedInterventionPurposes, getDescribedInterventionBankMatches } from '../src/soap-intervention-evidence.js';

test('uses documented actions without requiring a bank name', () => {
    const objective = 'Writer helped Ct separate his identity from anxiety. Writer and Ct explored recurring attachment patterns.';
    const result = getSupportedInterventionPurposes({
        interventions_and_purpose: [
            { intervention: 'Externalization', purpose: 'Separate identity from anxiety', evidence: 'helped Ct separate his identity from anxiety' },
            { intervention: 'Attachment exploration', purpose: 'Explore recurring attachment patterns', evidence: 'explored recurring attachment patterns' },
            { intervention: 'Exposure', purpose: 'Reduce avoidance', evidence: 'completed exposure practice' },
            { intervention: 'Externalization', purpose: 'Duplicate', evidence: 'helped Ct separate his identity from anxiety' }
        ]
    }, objective);
    assert.deepEqual(result.map(entry => entry.intervention), ['Externalization', 'Attachment exploration']);
});

test('matches described interventions and excludes topics alone', () => {
    const bank = ['PD: Exploration of Attachment Patterns', 'NT: Values Exploration', 'NT: Deconstruction', 'PD: Exploration of Core Beliefs'];
    const objective = 'Writer and Ct explored recurring attachment patterns.\nWriter guided Ct in deconstructing beliefs about identity.\nCt reported concerns about core beliefs.';
    assert.deepEqual(getDescribedInterventionBankMatches(objective, bank), [
        'PD: Exploration of Attachment Patterns',
        'NT: Deconstruction'
    ]);
});
