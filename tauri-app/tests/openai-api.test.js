import test from 'node:test';
import assert from 'node:assert/strict';
import {
    isOpenAITextModel, openAIReasoningEfforts, chooseOpenAIModel,
    buildOpenAIJsonRequest, openAIOutputText, requestOpenAIJson, openAIStatusMessage
} from '../src/openai-api.js';

test('lists text models and retains available selections', () => {
    assert.equal(isOpenAITextModel('gpt-6-luna'), true);
    assert.equal(isOpenAITextModel('o3'), true);
    assert.equal(isOpenAITextModel('gpt-4o-realtime-preview'), false);
    assert.equal(isOpenAITextModel('text-embedding-3-small'), false);
    assert.equal(chooseOpenAIModel(['gpt-4o', 'gpt-6-luna'], 'gpt-4o'), 'gpt-4o');
    assert.equal(chooseOpenAIModel(['gpt-4o', 'gpt-6-luna'], 'missing'), 'gpt-6-luna');
});
test('reasoning options and request match the selected model', () => {
    assert.ok(openAIReasoningEfforts('gpt-6-luna').includes('max'));
    assert.ok(openAIReasoningEfforts('gpt-5.6-luna').includes('none'));
    assert.ok(!openAIReasoningEfforts('gpt-6.3-astra').includes('none'));
    assert.ok(!openAIReasoningEfforts('gpt-5.5').includes('max'));
    assert.deepEqual(openAIReasoningEfforts('gpt-4o'), []);
    const payload = buildOpenAIJsonRequest('gpt-6-luna', 'max', 'system', 'user');
    assert.deepEqual(payload.reasoning, { effort: 'max' });
    assert.equal(payload.store, false);
    assert.equal(buildOpenAIJsonRequest('gpt-4o', 'max', 's', 'u').reasoning, undefined);
});
test('Responses output and errors are handled without exposing key', async () => {
    assert.equal(openAIOutputText({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: '{"ok":true}' }] }] }), '{"ok":true}');
    let request;
    const output = await requestOpenAIJson(async (url, init) => {
        request = { url, init };
        return { ok: true, json: async () => ({ status: 'completed', output_text: '{"ok":true}' }) };
    }, 'test-key', 'gpt-6-luna', 'max', 's', 'u');
    assert.equal(output, '{"ok":true}');
    assert.equal(request.url, 'https://api.openai.com/v1/responses');
    assert.equal(JSON.parse(request.init.body).reasoning.effort, 'max');
    await assert.rejects(requestOpenAIJson(async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'secret' } }) }), 'secret', 'gpt-4o', 'auto', 's', 'u'), /rejected the API key/);
    await assert.rejects(requestOpenAIJson(async () => ({ ok: true, json: async () => ({ status: 'incomplete' }) }), 'key', 'gpt-4o', 'auto', 's', 'u'), /did not complete/);
    assert.match(openAIStatusMessage(429, 'insufficient_quota'), /billing/);
});
