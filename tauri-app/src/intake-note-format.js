import { SOAP_SESSION_INFORMATION_FIELDS } from './soap-session-information.js';
import { formatMentalStatusExam, isMentalStatusExamComplete } from './mental-status-exam.js';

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

export const getMissingIntakeNoteFields = ({
    sessionInformation = {}, mentalStatusExam, promptFields = [], recommendedFrequency = '', signature = ''
} = {}) => {
    const missing = SOAP_SESSION_INFORMATION_FIELDS
        .filter(field => !String(sessionInformation[field.key] ?? '').trim())
        .map(field => field.documentationLabel);
    if (!isMentalStatusExamComplete(mentalStatusExam)) missing.push('Mental Status Exam');
    if (!promptFields.length) missing.push('Intake Session Prompts');
    for (const field of promptFields) {
        if (!String(field?.value ?? '').trim()) missing.push(field.label);
    }
    if (!String(recommendedFrequency || '').trim()) missing.push('Recommended Session Frequency');
    if (!String(signature || '').trim()) missing.push('Clinician / Credentials');
    return missing;
};

export const formatIntakeSessionCopyText = ({
    sessionInformation = '', mentalStatusExam, promptFields = [], recommendedFrequency = '', signature = ''
} = {}) => {
    const examText = formatMentalStatusExam(mentalStatusExam);
    const sections = [
        String(sessionInformation || '').trim(),
        examText ? `Mental Status Exam:\n${examText}` : '',
        formatPromptSection(promptFields),
        String(recommendedFrequency || '').trim() ? `Recommended Session Frequency: ${String(recommendedFrequency).trim()}` : '',
        String(signature || '').trim()
    ].filter(Boolean);
    return sections.join('\n\n');
};

export const formatIntakeSessionForTreatmentPlanImport = (promptFields = [], { mentalStatusExam, recommendedFrequency = '' } = {}) => {
    const examText = formatMentalStatusExam(mentalStatusExam);
    return [
        examText ? `Mental Status Exam:\n${examText}` : '',
        formatPromptSection(promptFields),
        String(recommendedFrequency || '').trim() ? `Recommended Session Frequency: ${String(recommendedFrequency).trim()}` : ''
    ].filter(Boolean).join('\n\n');
};
