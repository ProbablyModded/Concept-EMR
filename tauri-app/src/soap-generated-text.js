// Shared by the OpenAI and Vertex SOAP prompts, including section refreshes.
export const SOAP_CHART_TEXT_RULE = [
    'Return only chart content supported by the record in every SOAP field and candidate bullet.',
    'Never include drafting advice, requests to document something, suggested additions to the note, missing-information reminders, or comments addressed to the clinician.',
    'Do not write phrases such as “Suggest documenting…”, “Consider adding…”, or “The note should include…”. Omit unsupported details entirely.',
    'A Plan may include a clinical recommendation or next step only when it is documented as part of the actual treatment plan for this session. Attribute it accurately.'
].join(' ');

// Apply only to AI output. Clinician-entered and previously saved text is left alone.
const isDraftingInstruction = text => {
    const plain = String(text || '')
        .replace(/^\s*(?:[•*\-–—]+|\d+[.)])\s*/, '')
        .replace(/^(?:subjective|objective|assessment|plan|session focus|medical necessity|diagnostic support)\s*:\s*/i, '')
        .trim();
    const afterLabel = plain.match(/^[\p{L}\d /().,\-]{2,100}:\s*(.+)$/u)?.[1];
    if (afterLabel && afterLabel !== plain && isDraftingInstruction(afterLabel)) return true;
    return /^(?:suggest(?:ion|ions|ed)?|recommend(?:ation|ations|ed)?)(?:\s+(?:for|to)\s+[^:]+)?\s*:/i.test(plain)
        || /^(?:suggest|recommend|consider|please|ensure|remember to|try to|need to)\b/i.test(plain)
        || /^(?:should|could)\s+(?:document|include|add|record|clarify|specify|mention|describe)\b/i.test(plain)
        || /^(?:suggested|recommended)\s+(?:documentation|addition|revision|change|wording)\b/i.test(plain)
        || /^(?:(?:the|this|your)\s+)?(?:note|documentation|soap note|chart|record)\s+(?:should|could|must|needs? to|would benefit from|is missing|lacks?)\b/i.test(plain)
        || /^(?:it\s+(?:would|may|might|could)\s+(?:be\s+)?(?:helpful|useful|beneficial|appropriate|help)|it\s+is\s+(?:recommended|important|necessary))\b.*\b(?:document|include|add|record|clarify|assess|specify|mention|describe)/i.test(plain)
        || /^(?:(?:the|a)\s+)?(?:clinician|therapist|writer)\s+(?:should|could|needs? to|is encouraged to)\s+(?:document|include|add|record|clarify|specify|mention)\b/i.test(plain)
        || /^(?:further|additional)\s+documentation\s+(?:is\s+)?(?:needed|required|recommended)\b/i.test(plain);
};

export const cleanSoapGeneratedText = value => {
    if (typeof value !== 'string') return value;
    return value.split(/\r?\n/).flatMap(line => {
        if (!line.trim()) return [''];
        const prefix = line.match(/^\s*(?:[•*\-–—]|\d+[.)])\s+/)?.[0] || '';
        const content = line.slice(prefix.length);
        const sentences = content.split(/(?<=[.!?])\s+|;\s+(?=(?:suggest|recommend|consider|please|ensure)\b)/i);
        const kept = sentences.filter(sentence => !isDraftingInstruction(sentence)).join(' ').trim();
        return kept ? [prefix + kept] : [];
    }).join('\n').trim();
};

export const cleanSoapCoreResponse = response => {
    const cleaned = { ...response };
    for (const key of ['s', 'o', 'a', 'p']) {
        if (typeof cleaned[key] === 'string') cleaned[key] = cleanSoapGeneratedText(cleaned[key]);
    }
    for (const key of ['o_suggestion', 'a_suggestion', 'p_suggestion']) {
        if (!Array.isArray(cleaned[key])) continue;
        cleaned[key] = cleaned[key].flatMap(item => {
            if (typeof item === 'string') {
                const text = cleanSoapGeneratedText(item);
                return text ? [text] : [];
            }
            if (!item || typeof item !== 'object') return [];
            const next = { ...item };
            for (const field of ['original', 'suggested', 'text']) {
                if (typeof next[field] === 'string') next[field] = cleanSoapGeneratedText(next[field]);
            }
            return (next.suggested || next.text) ? [next] : [];
        });
    }
    return cleaned;
};
