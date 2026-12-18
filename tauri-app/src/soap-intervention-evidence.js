const comparable = value => String(value ?? '').toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const textValue = value => typeof value === 'string' ? value.trim() : '';

// Require a passage from Objective for each generated intervention.
export function getSupportedInterventionPurposes(payload, objective) {
    const raw = payload?.interventions_and_purpose ?? payload?.interventionsAndPurpose ?? [];
    const entries = Array.isArray(raw) ? raw : [raw];
    const source = comparable(objective);
    const seen = new Set();
    return entries.flatMap(entry => {
        if (!entry || typeof entry !== 'object') return [];
        const name = textValue(entry.intervention ?? entry.name ?? entry.intervention_name);
        const purpose = textValue(entry.purpose ?? entry.clinical_purpose ?? entry.rationale);
        const evidence = comparable(entry.evidence ?? entry.quote ?? entry.objective_excerpt);
        const key = comparable(name);
        if (!key || !purpose || evidence.length < 8 || !source.includes(evidence) || seen.has(key)) return [];
        seen.add(key);
        return [{ intervention: name, purpose }];
    });
}

// Match descriptions of actions to bank entries when a provider returns no matches.
export function getDescribedInterventionBankMatches(objective, bank) {
    const sentences = String(objective ?? '').split(/\n+|(?<=[.!?])\s+/);
    const rules = [
        [/^(?:explor|examin|discuss|review|facilitat)/, /\battachment (?:patterns|history|styles)\b/, /^exploration of attachment patterns$/],
        [/^(?:explor|examin|review|clarif)/, /\b(?:personal |core )?values\b/, /^values exploration$/],
        [/^(?:explor|examin|review|identif)/, /\bcore beliefs\b/, /^exploration of core beliefs$/],
        [/^(?:explor|examin|review|analy)/, /\b(?:relationship|relational) (?:patterns|history|templates)\b/, /^exploration of relationship patterns$/],
        [/^(?:explor|examin|review|identif)/, /\b(?:coping patterns|coping strategies|coping behaviors)\b/, /^exploration of coping patterns$/],
        [/^(?:explor|examin|review|identif)/, /\b(?:defense|defence) mechanisms\b/, /^explore defense mechanisms$/],
        [/^(?:deconstruct)/, /\b(?:narrative|beliefs|identity|story|stories)\b/, /^deconstruction$/],
        [/^(?:externaliz)/, /\b(?:anxiety|fear|self criticism|problem|narrative|distress)\b/, /^externalization$/],
        [/^(?:compar|highlight|examin|explor)/, /\b(?:discrepancy|discrepancies)\b/, /^developing discrepancy$/],
        [/^(?:ask|us|guid|facilitat)/, /\bsocratic (?:questions|questioning|inquiry)\b/, /^socratic questioning$/],
        [/^(?:refram|us|provid)/, /\bcognitive reframing\b/, /^cognitive reframing$/]
    ];
    const actionLines = sentences.map(line => comparable(line.replace(/^\s*[•*-]\s*/, '')))
        .filter(line => /^(?:writer(?: and ct)?|ct and writer)\s+/.test(line))
        .map(line => line.replace(/^(?:writer(?: and ct)?|ct and writer)\s+/, '')
            .replace(/^(?:guided|assisted|helped) ct (?:in |to )?/, '')
            .replace(/^(?:used|utilized|facilitated|conducted|provided)\s+/, ''));
    return (Array.isArray(bank) ? bank : []).filter(name => {
        const core = comparable(String(name).replace(/^[A-Za-z][A-Za-z\s/&-]{0,12}:\s*/, ''));
        return rules.some(([verb, topic, label]) => label.test(core) && actionLines.some(line => verb.test(line) && topic.test(line)));
    });
}
