import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for (const path of ['index.html', 'src/index.html']) {
    test(`${path} supports configurable SOAP platforms and section order`, async () => {
        const html = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');

        assert.match(html, /id="ehrConfigurationBtn"/);
        assert.match(html, /id="soapConfigurationModal"/);
        assert.match(html, /id="soapPlatformSectionsList"/);
        assert.match(html, /id="clientSoapPlatformSelect"/);
        assert.match(html, /id="clientInfoPronounsSelect"/);
        assert.match(html, /id="clientInformationModal"/);
        assert.match(html, /id="clientSessionTypeSelect"/);
        assert.match(html, /id="sessionTypeOverrideSelect"/);
        assert.match(html, /option value="family">Family/);
        assert.match(html, /id="sessionMembersWrap"/);
        assert.match(html, /id="sessionMembersList"/);
        assert.match(html, /const hasAssignedSessionMembers =/);
        assert.match(html, /const getSessionMembersContext =/);
        assert.match(html, /session-member-role/);
        assert.match(html, /const SOAP_PLATFORM_SECTION_DEFS =/);
        assert.match(html, /key: 'mentalStatusExam', label: 'Mental Status Exam'/);
        assert.match(html, /key: 'sessionInformation', label: 'Session Information'/);
        assert.match(html, /normalizeSoapPlatformSessionInformationDefaults/);
        assert.match(html, /SOAP_SESSION_INFORMATION_LEGACY_SECTION_TO_FIELD/);
        assert.match(html, /key: 'diagnosisWithSubstantiation', label: 'Diagnosis with substantiation'/);
        assert.match(html, /key: 'diagnosisWithoutSubstantiation', label: 'Diagnosis without substantiation'/);
        assert.match(html, /key: 'presentingProblem', label: 'Presenting Problem'/);
        assert.match(html, /key: 'sessionFocus', label: 'Session Focus'/);
        assert.match(html, /seen\.has\('presentingProblem'\) && !seen\.has\('sessionFocus'\)/);
        assert.match(html, /key: 'treatmentPlan', label: 'Treatment Plan'/);
        assert.match(html, /key: 'interventionsAndPurpose', label: 'Interventions and Purpose'/);
        assert.match(html, /key: 'treatmentGoalProgress', label: 'Treatment Goal Progress'/);
        assert.match(html, /'interventionsAndPurpose',[\s\S]*'treatmentGoalProgress'/);
        assert.match(html, /const SOAP_PLATFORM_NEW_OPTION_KEYS = new Set/);
        assert.doesNotMatch(html, /id="openSoapConfigurationBtn"/);
        assert.match(html, /const getDefaultSoapPlatforms =/);
        assert.match(html, /const normalizeSoapPlatforms =/);
        assert.match(html, /const getClientSoapPlatform =/);
        assert.match(html, /const hasAssignedClientPreferredPronouns =/);
        assert.match(html, /const hasAssignedClientSessionType =/);
        assert.match(html, /const normalizeOptionalSessionType =/);
        assert.match(html, /const getSessionTypeForAppointment =/);
        assert.match(html, /const getMissingSoapClientRequirements =/);
        const profileStart = html.indexOf('<div id="clientInformationModal"');
        const instructionsStart = html.indexOf('<div id="customInstructionsModal"');
        const profileEnd = html.indexOf('<div id="archivedClientsModal"', profileStart);
        const profileSection = html.slice(profileStart, profileEnd);
        const instructionsEnd = html.indexOf('<!-- SOAP Instructions Modal -->', instructionsStart);
        const instructionsSection = html.slice(instructionsStart, instructionsEnd);
        assert.match(profileSection, /id="clientSessionTypeSelect"/);
        assert.match(profileSection, /id="clientSoapPlatformSelect"/);
        assert.doesNotMatch(instructionsSection, /id="clientSessionTypeSelect"|id="clientSoapPlatformSelect"/);
        assert.match(instructionsSection, /Session Type Override/);
        assert.match(instructionsSection, /Use Client Information default/);
        assert.match(html, /appointment\.sessionTypeOverride = sessionTypeOverride/);
        assert.match(html, /sessionTypeOverrideSelect\.value = normalizeOptionalSessionType\(appointment\?\.sessionTypeOverride\)/);
        assert.match(html, /client\.sessionType = selectedSessionType \|\| getClientSessionType\(client\)/);
        assert.match(html, /client\.soapPlatformId = getSoapPlatformById\(clientSoapPlatformSelect\.value\)\?\.id \|\| ''/);
        assert.match(html, /getSessionTypeForAppointment\(client, appointment\)/);
        assert.match(html, /client\.sessionTypeAssigned = normalizedSessionType === 'couple' \|\| normalizedSessionType === 'family'/);
        assert.match(html, /row\.draggable = false/);
        assert.doesNotMatch(html, /row\.addEventListener\('drag(?:start|end|over|leave)|row\.addEventListener\('drop'/);
        assert.match(html, /const getSoapPlatformSectionKeys =/);
        assert.match(html, /const getSoapPlatformSectionKeysForAppointment =/);
        assert.match(html, /const SOAP_PLATFORM_LEGACY_DEFAULT_ORDER =/);
        assert.match(html, /SOAP_PLATFORM_NEW_OPTION_KEYS/);
        assert.match(html, /appointment\.soapPlatformSnapshot/);
        assert.match(html, /captureSoapPlatformSnapshot\(appointment, client\)/);
        assert.match(html, /const reorderSoapPlatformSections =/);
        assert.match(html, /dragHandle\.addEventListener\('pointerdown'/);
        assert.match(html, /document\.addEventListener\('pointermove', dragState\.moveListener, true\)/);
        assert.match(html, /document\.addEventListener\('pointerup', dragState\.upListener, true\)/);
        assert.match(html, /dragHandle\.addEventListener\('keydown'/);
        assert.match(html, /aria-keyshortcuts', 'ArrowUp ArrowDown'/);
        assert.match(html, /insertAfter = false/);
        assert.match(html, /soapContentEl\.replaceChildren\(/);
        assert.match(html, /configuredSoapSections\.map\(sectionKey => soapSectionsByKey\.get\(sectionKey\)/);
    });

    test(`${path} requires a client platform before SOAP generation`, async () => {
        const html = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');

        assert.match(html, /const generateSoapNote = async \(\) =>/);
        assert.match(html, /const client = findClient\(selectedClientId\);/);
        assert.match(html, /const missingSoapRequirements = getMissingSoapClientRequirements\(client, appointment\);/);
        assert.match(html, /getSoapGenerationRequirementMessage\(missingSoapRequirements\)/);
        assert.match(html, /Before generating a SOAP note, \$\{requirements \|\| 'complete the required client information'\}/);
        assert.match(html, /select the client's physical location in Session Information/);
        assert.match(html, /sessionMembers: 'all session members, their roles for family sessions, and their pronouns'/);
        assert.match(html, /client\.sessionMembers = normalizeSessionMembers\(sessionMembersDraft\)/);
        assert.match(html, /renderClientSoapPlatformOptions\(client\?\.soapPlatformId \|\| ''\)/);
        assert.match(html, /clientSessionTypeSelect\.value = hasAssignedClientSessionType\(client\) \? getClientSessionType\(client\) : ''/);
    });

    test(`${path} generates only configured post-Objective fields`, async () => {
        const html = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');

        assert.match(html, /const requestedSupportFields = \[\s*'sessionFocus'[\s\S]*?'symptoms'[\s\S]*?'functionalImpact'[\s\S]*?'rulaInterventions'[\s\S]*?'response'[\s\S]*?'progressTowardGoals'[\s\S]*?\]\s*\.filter/);
        assert.match(html, /fetchSupportFieldsFromAI\(client, appointment, requestedSupportFields\)/);
        assert.match(html, /const interventionsEnabled = isSoapPlatformSectionEnabled\(client, 'interventions'\)/);
        assert.match(html, /const fetchSupportFieldsFromAI = async \(client, appointment, requestedFields/);
        assert.match(html, /Do not write or return fields that were not requested/);
        assert.match(html, /result\.missingFields = \[\.\.\.requested\]/);
        assert.match(html, /supportFields\.missingFields\?\.includes\(fieldKey\)/);
        assert.match(html, /Interventions and Purpose, use the completed Objective section and the exact interventions identified from it/);
        assert.match(html, /Interventions identified from the organized Objective section \(use these names only\)/);
        for (const fieldKey of ['symptoms', 'functionalImpact', 'rulaInterventions', 'response', 'progressTowardGoals']) {
            assert.match(html, new RegExp("key: '" + fieldKey + "', label:"));
        }
        assert.match(html, /const SOAP_SYMPTOM_OPTIONS = \[/);
        assert.match(html, /const SOAP_RULA_TREATMENT_APPROACHES = \[/);
        assert.match(html, /const SOAP_RULA_SPECIFIC_INTERVENTIONS = \[/);
        assert.match(html, /type === 'response' \? 'Suggested Response:'/);
        assert.match(html, /type === 'o' \? 'Add to Objective' : 'Accept'/);
        assert.match(html, /Approve &amp; Generate/);
        assert.match(html, /No session-supported content was returned\. Use Refresh to try again or enter text manually\./);
        assert.match(html, /ensureSoapSupportFieldReviewState\(appointment\)\.response = true/);
    });

    test(`${path} renders the selectable diagnosis and treatment-plan output sections`, async () => {
        const html = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');

        assert.match(html, /data-soap-section-key="diagnosisWithSubstantiation"/);
        assert.match(html, /data-soap-section-key="diagnosisWithoutSubstantiation"/);
        assert.match(html, /data-soap-section-key="presentingProblem"/);
        assert.match(html, /data-soap-section-key="sessionFocus"/);
        assert.match(html, /data-soap-section-key="treatmentPlan"/);
        assert.match(html, /const formatDiagnosisWithSubstantiationText =/);
        assert.match(html, /return substantiation \? `\$\{name\}\\n\$\{substantiation\}` : name;/);
        assert.match(html, /const formatDiagnosisWithoutSubstantiationText =/);
        assert.match(html, /const formatTreatmentPlanCopyText =/);
        assert.match(html, /id="soapTreatmentPlan" class="soap-textarea soap-static-textarea" readonly/);
        assert.match(html, /const renderSoapTreatmentPlanCopyControls =/);
        assert.match(html, /id="soapTreatmentPlanCopyItem"/);
        assert.match(html, /data-goal-id="\$\{escapeGoalDraftHtml\(option\.goalId\)\}" data-objective-id=/);
        assert.match(html, /clickedButton\?\.id === 'copySoapTreatmentPlanItemBtn'/);
        assert.doesNotMatch(html, /renderSoapTreatmentPlanItems/);
        assert.match(html, /renderedSoapSections\.forEach\(sectionElement =>/);
        assert.match(html, /data-soap-section-key="sessionInformation"/);
        assert.match(html, /id="soapPlatformSessionInformationList"/);
        assert.match(html, /soap-config-session-info-row/);
        assert.match(html, /activePlatform\.sessionInformationDefaults\[field\.key\] = checkbox\.checked/);
        assert.doesNotMatch(html, /soap-session-info-checkbox/);
    });
}
