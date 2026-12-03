const normalizeGeneratedText = (value) => {
    if (value === null || value === undefined) return '';
    if (Array.isArray(value)) {
        return value.map(normalizeGeneratedText).filter(Boolean).join(' ').trim();
    }
    if (typeof value === 'object') {
        const preferredKeys = [
            'statement', 'summary', 'description', 'text', 'evidence', 'supporting_evidence',
            'supportingEvidence', 'example', 'response', 'client_response', 'clientResponse',
            'goal_progress', 'goalProgress', 'progress', 'impact', 'effect', 'verbal',
            'behavioral', 'emotional', 'functional'
        ];
        const preferredValues = preferredKeys
            .filter(key => Object.prototype.hasOwnProperty.call(value, key))
            .map(key => value[key])
            .filter(item => item !== null && item !== undefined);
        const values = preferredValues.length > 0 ? preferredValues : Object.values(value);
        return values.map(normalizeGeneratedText).filter(Boolean).join(' ').trim();
    }
    return String(value).trim();
};

const normalizeAreaToken = (value) => String(value || '').toLocaleLowerCase().replace(/[^a-z0-9]/g, '');

const resolveFunctionalImpactArea = (value, allowedAreas) => {
    const token = normalizeAreaToken(value);
    const byToken = new Map(allowedAreas.map(area => [normalizeAreaToken(area), area]));
    if (byToken.has(token)) return byToken.get(token);

    if (['work', 'workplace', 'employment', 'job', 'career', 'occupational'].some(alias => token.includes(alias))) {
        return byToken.get('work') || allowedAreas.find(area => normalizeAreaToken(area) === 'work') || null;
    }
    if (['social', 'relational', 'relationship', 'interpersonal'].some(alias => token.includes(alias))) {
        return byToken.get('sociallyrelationally') || allowedAreas.find(area => normalizeAreaToken(area).includes('social')) || null;
    }
    if (['school', 'academic', 'education'].some(alias => token.includes(alias))) {
        return byToken.get('school') || allowedAreas.find(area => normalizeAreaToken(area) === 'school') || null;
    }
    if (['dailyliving', 'activitiesofdailyliving', 'adl', 'selfcare'].some(alias => token.includes(alias))) {
        return byToken.get('activitiesfordailyliving')
            || allowedAreas.find(area => normalizeAreaToken(area).includes('dailyliving'))
            || null;
    }
    if (token.includes('other')) return byToken.get('other') || allowedAreas.find(area => normalizeAreaToken(area) === 'other') || null;
    return null;
};

const parseImpactLine = (line) => {
    const cleaned = String(line || '').replace(/^\s*[-*•]\s*/, '').trim();
    const match = cleaned.match(/^([^:–—-]{2,60}?)\s*[:–—-]\s*(.+)$/);
    return match ? { area: match[1].trim(), impact: match[2].trim() } : { area: '', impact: cleaned };
};

export const normalizeSoapFunctionalImpactFromAi = (aiPayload, allowedAreas = []) => {
    const raw = aiPayload?.functional_impact ?? aiPayload?.functionalImpact ?? [];
    let entries = [];
    if (Array.isArray(raw)) {
        entries = raw;
    } else if (typeof raw === 'string') {
        entries = raw.split(/\r?\n/).map(parseImpactLine).filter(entry => entry.impact);
    } else if (raw && typeof raw === 'object') {
        if (['area', 'category', 'domain', 'impact', 'description', 'evidence', 'text']
            .some(key => Object.prototype.hasOwnProperty.call(raw, key))) {
            entries = [raw];
        } else if (Array.isArray(raw.impacts) || Array.isArray(raw.items)) {
            entries = raw.impacts || raw.items;
        } else {
            entries = Object.entries(raw).map(([area, impact]) => ({ area, impact }));
        }
    }

    const impacts = new Map();
    const unlabelled = [];
    entries.forEach(entry => {
        const normalizedEntry = typeof entry === 'string' ? parseImpactLine(entry) : entry;
        const areaText = String(normalizedEntry?.area ?? normalizedEntry?.category ?? normalizedEntry?.domain ?? '').trim();
        const impact = normalizeGeneratedText(
            normalizedEntry?.impact
                ?? normalizedEntry?.description
                ?? normalizedEntry?.evidence
                ?? normalizedEntry?.text
                ?? normalizedEntry?.effect
                ?? normalizedEntry?.functional_impact
                ?? ''
        );
        if (!impact) return;

        const area = resolveFunctionalImpactArea(areaText, allowedAreas);
        if (!area) {
            unlabelled.push(impact);
            return;
        }
        impacts.set(area, impacts.has(area) ? `${impacts.get(area)} ${impact}` : impact);
    });

    const lines = [...impacts.entries()].map(([area, impact]) => `• ${area}: ${impact}`);
    unlabelled.forEach(impact => lines.push(`• ${impact}`));
    return [...new Set(lines)].join('\n');
};

export const normalizeSoapResponseFromAi = (aiPayload) => {
    const raw = aiPayload?.response ?? aiPayload?.client_response ?? aiPayload?.clientResponse ?? '';
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const responseKeys = [
            'client_response', 'clientResponse', 'verbal_response', 'verbalResponse',
            'behavioral_response', 'behavioralResponse', 'emotional_response', 'emotionalResponse',
            'functional_response', 'functionalResponse', 'response_to_intervention',
            'response', 'summary', 'description', 'statement', 'text', 'evidence', 'observation'
        ];
        const values = responseKeys
            .filter(key => Object.prototype.hasOwnProperty.call(raw, key))
            .map(key => normalizeGeneratedText(raw[key]))
            .filter(Boolean);
        return (values.length ? values : [normalizeGeneratedText(raw)]).filter(Boolean).join(' ').trim();
    }
    return normalizeGeneratedText(raw);
};

const normalizeProgressEntry = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return normalizeGeneratedText(value);
    const summary = value.statement ?? value.summary ?? value.description ?? value.text;
    if (summary) return normalizeGeneratedText(summary);

    const goal = normalizeGeneratedText(value.goal ?? value.objective ?? value.goal_or_objective ?? value.goalOrObjective);
    const progress = normalizeGeneratedText(value.progress ?? value.status ?? value.rating ?? value.progress_description ?? value.progressDescription);
    const evidence = normalizeGeneratedText(value.supporting_evidence ?? value.supportingEvidence ?? value.evidence ?? value.example ?? value.observation);
    const parts = [];
    if (goal) parts.push(`Goal / Objective: ${goal}`);
    if (progress) parts.push(`Progress: ${progress}`);
    if (evidence) parts.push(`Supporting Evidence: ${evidence}`);
    return parts.length ? parts.join('. ') : normalizeGeneratedText(value);
};

export const normalizeSoapProgressTowardGoalsFromAi = (aiPayload) => {
    const raw = aiPayload?.progress_toward_goals ?? aiPayload?.progressTowardGoals ?? aiPayload?.goal_progress ?? '';
    if (Array.isArray(raw)) return raw.map(normalizeProgressEntry).filter(Boolean).join('\n\n');
    return normalizeProgressEntry(raw);
};
