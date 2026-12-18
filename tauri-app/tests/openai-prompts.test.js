import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
    OPENAI_PROMPT_VERSION, buildOpenAICoreSoapPrompt, buildOpenAITreatmentPlanPrompt,
    buildOpenAITaskPrompt, getOpenAIResponseSchema
} from '../src/openai-prompts.js';
import { buildOpenAIJsonRequest, requestOpenAIJson } from '../src/openai-api.js';

test('OpenAI prompts retain clinical boundaries and clinician preferences', () => {
    const core = buildOpenAICoreSoapPrompt('Custom clinician preference', '8–10');
    assert.match(core, /Custom clinician preference/);
    assert.match(core, /Never generate Subjective suggestions/);
    assert.match(core, /not proof|not establish|do not establish/);
    assert.match(core, /8–10/);
    assert.match(core, /Cts/);
    assert.match(buildOpenAITreatmentPlanPrompt('Custom goals preference'), /Custom goals preference/);
    assert.match(buildOpenAITaskPrompt('medicalNecessity', 'Existing rules'), /mental-health need/);
    assert.match(buildOpenAITaskPrompt('medicalNecessity', 'Existing rules'), /Existing rules/);
    assert.match(OPENAI_PROMPT_VERSION, /^openai-clinical-v/);
});

test('structured responses use strict schemas and preserve request settings', async () => {
    for (const task of ['coreSoap', 'treatmentPlan', 'objectiveOrder', 'objectiveGroups', 'diagnosticSupport', 'medicalNecessity', 'sessionFocus', 'interventionPurpose', 'interventionEvidence', 'interventionBank']) {
        const schema = getOpenAIResponseSchema(task);
        assert.equal(schema.schema.additionalProperties, false);
        assert.deepEqual(schema.schema.required, Object.keys(schema.schema.properties));
        const payload = buildOpenAIJsonRequest('gpt-6-luna', 'max', 's', 'u', 'fast', schema);
        assert.equal(payload.text.format.type, 'json_schema');
        assert.equal(payload.text.format.strict, true);
        assert.equal(payload.service_tier, 'fast');
    }
    let body;
    await requestOpenAIJson(async (_url, init) => {
        body = JSON.parse(init.body);
        return { ok: true, json: async () => ({ output_text: '{"ordered_items":[]}' }) };
    }, 'test-key', 'gpt-6-luna', 'max', 's', 'u', 'default', undefined, getOpenAIResponseSchema('objectiveOrder'));
    assert.equal(body.text.format.name, 'smartemr_objectiveOrder');
    assert.ok(body.text.format.schema.properties.ordered_items);
    assert.equal(getOpenAIResponseSchema('supportFields'), undefined);
});

test('OpenAI routing keeps other providers on existing prompts', async () => {
    const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
    const mirror = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.equal(html, mirror);
    assert.match(html, /buildOpenAICoreSoapPrompt\(guidance/);
    assert.match(html, /buildOpenAITreatmentPlanPrompt\(guidance\)/);
    assert.match(html, /buildOpenAITaskPrompt\(task, systemPrompt\), userPrompt/);
    assert.match(html, /fetchOrganizedObjectiveFromAI[\s\S]*?requestJsonObjectFromCurrentProvider\(systemPrompt, userPrompt, 'objectiveOrder'\)/);
    assert.match(html, /fetchObjectiveRedundancyReviewFromAI[\s\S]*?requestJsonObjectFromCurrentProvider\(systemPrompt, userPrompt, 'objectiveGroups'\)/);
    const vertex = html.slice(html.indexOf('const generateSoapNoteWithVertex'), html.indexOf('const generateSoapNoteWithVertex') + 5000);
    assert.doesNotMatch(vertex, /buildOpenAICoreSoapPrompt/);
});
