const normalizePromptFields = (promptFields = []) => promptFields
    .map(field => ({
        label: String(field?.label || '').trim(),
        value: String(field?.value || '').trim()
    }))
    .filter(field => field.label && field.value);

const formatPromptSection = promptFields => {
    const entries = normalizePromptFields(promptFields);
    return entries.length
        ? `Intake Session Prompts:\n${entries.map(field => `${field.label}:\n${field.value}`).join('\n\n')}`
        : '';
};

export const formatIntakeSessionCopyText = ({ sessionInformation = '', promptFields = [], signature = '' } = {}) => {
    const sections = [
        String(sessionInformation || '').trim(),
        formatPromptSection(promptFields),
        String(signature || '').trim()
    ].filter(Boolean);
    return sections.join('\n\n');
};

export const formatIntakeSessionForTreatmentPlanImport = (promptFields = []) => formatPromptSection(promptFields);
