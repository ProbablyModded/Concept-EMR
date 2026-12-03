import test from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeSoapFunctionalImpactFromAi,
    normalizeSoapProgressTowardGoalsFromAi,
    normalizeSoapResponseFromAi
} from '../src/soap-support-normalizers.js';

const functionalImpactAreas = [
    'Work',
    'Socially/Relationally',
    'School',
    'Activities for Daily living',
    'Other'
];

test('functional impact accepts single objects, aliases, and nested evidence values', () => {
    const value = normalizeSoapFunctionalImpactFromAi({
        functional_impact: [
            { area: 'Workplace', impact: { description: 'Ct avoids speaking during team meetings.' } },
            { category: 'Social / Relationships', evidence: 'Ct reports withdrawing from friends.' },
            { domain: 'ADLs', text: 'Ct reports difficulty maintaining a routine.' }
        ]
    }, functionalImpactAreas);

    assert.equal(value, [
        '• Work: Ct avoids speaking during team meetings.',
        '• Socially/Relationally: Ct reports withdrawing from friends.',
        '• Activities for Daily living: Ct reports difficulty maintaining a routine.'
    ].join('\n'));
});

test('functional impact preserves plain text and object-shaped model output', () => {
    assert.equal(
        normalizeSoapFunctionalImpactFromAi({ functionalImpact: 'Work: Ct missed two shifts.' }, functionalImpactAreas),
        '• Work: Ct missed two shifts.'
    );
    assert.equal(
        normalizeSoapFunctionalImpactFromAi({ functional_impact: { area: 'School', impact: 'Ct reports missed assignments.' } }, functionalImpactAreas),
        '• School: Ct reports missed assignments.'
    );
});

test('response accepts structured response detail without adding unrelated DARP fields', () => {
    assert.equal(
        normalizeSoapResponseFromAi({
            response: {
                verbal_response: 'Ct stated the grounding exercise felt useful.',
                emotional_response: 'Ct appeared calmer afterward.',
                intervention: 'Writer practiced grounding.',
                plan: 'Continue next session.'
            }
        }),
        'Ct stated the grounding exercise felt useful. Ct appeared calmer afterward.'
    );
});

test('progress accepts structured goal, progress, and evidence output', () => {
    assert.equal(
        normalizeSoapProgressTowardGoalsFromAi({
            progress_toward_goals: [{
                goal: 'Use coping strategies to manage anxiety',
                progress: 'Partial progress',
                supporting_evidence: 'Ct practiced paced breathing before a work meeting.'
            }]
        }),
        'Goal / Objective: Use coping strategies to manage anxiety. Progress: Partial progress. Supporting Evidence: Ct practiced paced breathing before a work meeting.'
    );
});

test('empty model output remains empty instead of inventing clinical content', () => {
    assert.equal(normalizeSoapFunctionalImpactFromAi({ functional_impact: [] }, functionalImpactAreas), '');
    assert.equal(normalizeSoapResponseFromAi({ response: '' }), '');
    assert.equal(normalizeSoapProgressTowardGoalsFromAi({ progress_toward_goals: '' }), '');
});
