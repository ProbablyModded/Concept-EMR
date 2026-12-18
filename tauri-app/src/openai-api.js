export function isOpenAITextModel(id) {
    return typeof id === 'string' && /^(gpt-|o[1-9])/.test(id)
        && !/(audio|realtime|transcrib|tts|image|embedding|moderation|instruct|search|codex|whisper|dall-e)/i.test(id);
}

export function openAIReasoningEfforts(model) {
    if (/-pro(?:-|$)/.test(model) && /^gpt-5\.[2-5]/.test(model)) return ['medium', 'high', 'xhigh'];
    if (/^gpt-6(?:[.-]|$)/.test(model) || /^gpt-5\.6(?:[.-]|$)/.test(model)) {
        const optionalNone = /^gpt-5\.6(?:[.-]|$)/.test(model) || /^gpt-6-(?:sol|terra|luna)(?:-|$)/.test(model) || /^gpt-6\.1-terra(?:-|$)/.test(model);
        return [...(optionalNone ? ['none'] : []), 'low', 'medium', 'high', 'xhigh', 'max'];
    }
    if (/^gpt-5\.[2-5](?:[.-]|$)/.test(model)) return ['none', 'low', 'medium', 'high', 'xhigh'];
    if (/^gpt-5\.1(?:[.-]|$)/.test(model)) return ['none', 'low', 'medium', 'high'];
    if (/^gpt-5(?:-|$)/.test(model)) return ['minimal', 'low', 'medium', 'high'];
    if (/^o(?:1|3|4)(?:-|$)/.test(model) && !/-pro(?:-|$)/.test(model)) return ['low', 'medium', 'high'];
    return [];
}

export function chooseOpenAIModel(models, saved) {
    if (models.includes(saved)) return saved;
    return ['gpt-6.2-sol', 'gpt-6-luna', 'gpt-5.6-sol', 'gpt-5.5', 'gpt-4o']
        .find(id => models.includes(id)) || models[0] || '';
}

export function buildOpenAIJsonRequest(model, effort, system, user, serviceTier = 'default', responseSchema) {
    const payload = {
        model,
        input: [{ role: 'system', content: system }, { role: 'user', content: user }],
        text: { format: responseSchema
            ? { type: 'json_schema', name: responseSchema.name, strict: true, schema: responseSchema.schema }
            : { type: 'json_object' } },
        store: false,
        service_tier: serviceTier === 'fast' ? 'fast' : 'default'
    };
    if (openAIReasoningEfforts(model).includes(effort)) payload.reasoning = { effort };
    return payload;
}

export function openAIOutputText(data) {
    if (typeof data?.output_text === 'string') return data.output_text;
    return (data?.output || []).filter(item => item.type === 'message')
        .flatMap(item => item.content || [])
        .filter(part => part.type === 'output_text' && typeof part.text === 'string')
        .map(part => part.text).join('\n');
}

export function openAIStatusMessage(status, code) {
    if (status === 401) return 'OpenAI rejected the API key. Check the key and its project permissions.';
    if (status === 403) return 'This project or key does not have permission for this operation or model.';
    if (status === 429) return code === 'insufficient_quota'
        ? 'OpenAI API quota is exhausted. Check API billing and project limits.'
        : 'OpenAI rate or quota limit reached. Check API billing and rate limits.';
    if (status === 404) return 'The selected OpenAI model is unavailable to this project.';
    if (status === 400) return 'OpenAI rejected the request. Check the selected model and reasoning strength.';
    return 'OpenAI request failed (HTTP ' + status + ').';
}

export async function requestOpenAIJson(fetchImpl, key, model, effort, system, user, serviceTier = 'default', onServiceTier, responseSchema) {
    const response = await fetchImpl('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify(buildOpenAIJsonRequest(model, effort, system, user, serviceTier, responseSchema))
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(openAIStatusMessage(response.status, data?.error?.code));
    if (data.status === 'incomplete' || data.status === 'failed') {
        throw new Error('OpenAI did not complete the response. Try a lower reasoning strength or another model.');
    }
    if (typeof onServiceTier === 'function') onServiceTier(data.service_tier);
    const output = openAIOutputText(data);
    if (!output.trim()) throw new Error('OpenAI returned no text. Check the model and reasoning strength.');
    return output;
}
