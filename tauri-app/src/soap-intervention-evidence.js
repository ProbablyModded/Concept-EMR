const comparable = value => String(value ?? '').toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const textValue = value => typeof value === 'string' ? value.trim() : '';

export const INTERVENTION_PURPOSE_RULE = [
    'Describe interventions that actually occurred using past tense for the action and purpose.',
    'Use the most specific matching name from the supplied intervention bank whenever the Objective supports it. Prefer these names over synonyms or newly invented labels.',
    'Include a concise, descriptive intervention outside the bank only when no bank entry adequately describes a distinct documented action. Do not add interventions to meet a count.',
    'Return the exact bank name in the intervention field when matched. Write each purpose as a short past tense clause, such as "Helped Ct identify recurring attachment expectations." Avoid claiming an outcome that was not documented.'
].join(' ');

const withoutModality = value => String(value || '').trim().replace(/^[^:–—]{1,30}(?:\:|\s[–—])\s*/, '');
const nameToken = value => comparable(withoutModality(value));

// Keep the bank name for matching and copying while displaying a past tense action.
export function formatInterventionActionLabel(name) {
    const label = withoutModality(name);
    if (!label) return '';
    const replacements = [
        [/^exploration of\s+/i, 'Explored '], [/^explore\s+/i, 'Explored '],
        [/^identifying\s+/i, 'Identified '], [/^developing\s+/i, 'Developed '],
        [/^eliciting\s+/i, 'Elicited '], [/^evoking\s+/i, 'Evoked '],
        [/^choreographing\s+/i, 'Choreographed '], [/^restructuring\s+/i, 'Restructured '],
        [/^use of\s+/i, 'Used '], [/^used\s+/i, 'Used '], [/^explored\s+/i, 'Explored ']
    ];
    for (const [pattern, replacement] of replacements) {
        if (pattern.test(label)) return label.replace(pattern, replacement);
    }
    if (/^(?:identified|developed|elicited|evoked|reframed|deconstructed|validated|reviewed|examined|helped|assisted|addressed|practiced)\b/i.test(label)) return label;
    return 'Used ' + label;
}

export function resolveInterventionBankName(name, bank = []) {
    const token = comparable(name);
    if (!token) return '';
    const exact = bank.find(entry => comparable(entry) === token);
    if (exact) return exact;
    const matches = bank.filter(entry => nameToken(entry) === nameToken(name)
        || comparable(formatInterventionActionLabel(entry)) === token);
    return matches.length === 1 ? matches[0] : '';
}

export function formatGeneratedInterventionPurposes(text, bank = []) {
    const seen = new Set();
    return String(text || '').split(/\r?\n/).flatMap(line => {
        const clean = line.replace(/^\s*(?:[•*-]|\d+[.)])\s*/, '').trim();
        const separator = clean.indexOf(' - ');
        if (separator < 1) return [];
        const name = clean.slice(0, separator).trim();
        let purpose = clean.slice(separator + 3).trim();
        if (/^to\s+/i.test(purpose)) purpose = 'Worked ' + purpose[0].toLowerCase() + purpose.slice(1);
        else if (/^help\s+/i.test(purpose)) purpose = 'Helped ' + purpose.slice(5);
        else if (/^(?:identify|explore|clarify|support|address|examine|develop|practice|recognize|understand)\b/i.test(purpose)) {
            purpose = 'Worked to ' + purpose[0].toLowerCase() + purpose.slice(1);
        }
        const canonical = resolveInterventionBankName(name, bank);
        const label = formatInterventionActionLabel(canonical || name);
        const key = comparable(label);
        if (!key || !purpose || seen.has(key)) return [];
        seen.add(key);
        return ['• ' + label + ' - ' + purpose];
    }).join('\n');
}

export function getInterventionNameFromActionLabel(label, bank = []) {
    const token = comparable(label);
    const match = bank.find(name => comparable(formatInterventionActionLabel(name)) === token);
    return match || String(label || '').replace(/^Used\s+/i, '').trim();
}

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
