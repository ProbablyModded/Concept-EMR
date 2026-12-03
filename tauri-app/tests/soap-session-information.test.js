import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
    SOAP_SESSION_INFORMATION_FIELDS,
    areSoapSessionInformationValuesComplete,
    formatSoapSessionInformation,
    formatSoapDateForDocumentation,
    formatPsychotherapyTimeEntry,
    getClientPhysicalLocations,
    normalizeSoapSessionInformationInclusion,
    parsePsychotherapyTimeEntry,
    resolveSoapPhysicalLocation
} from '../src/soap-session-information.js';

test('Session Information emits checked items in the requested order under one heading', () => {
    const text = formatSoapSessionInformation({
        client: 'Jane Doe',
        additionalParticipants: 'None',
        dateOfService: formatSoapDateForDocumentation('11/10/2026'),
        psychotherapyStartTime: '10:00 AM',
        psychotherapyEndTime: '10:53 AM',
        actualPsychotherapyMinutes: '53 minutes',
        modality: 'Telehealth',
        clientPhysicalLocation: 'Home: 12 Main St',
        serviceTypeCpt: '90837 — Individual psychotherapy, 60 minutes'
    });

    assert.equal(text, [
        'Session Information:',
        'Client: Jane Doe',
        'Additional Participants: None',
        'Date of Service: 11/10/2026',
        'Psychotherapy Start Time: 10:00 AM',
        'Psychotherapy End Time: 10:53 AM',
        'Actual Time of Psychotherapy: 53 minutes',
        'Modality: Telehealth',
        "Client's Location: Home: 12 Main St",
        'CPT Code: 90837 — Individual psychotherapy, 60 minutes'
    ].join('\n'));
});

test('documentation labels remain full length and service dates use padded MM/DD/YYYY', () => {
    assert.equal(formatSoapDateForDocumentation('2026-12-03'), '12/03/2026');
    assert.equal(formatSoapDateForDocumentation('12/3/2026'), '12/03/2026');
    assert.equal(formatSoapDateForDocumentation('November 10, 2026'), 'November 10, 2026');
});

test('combined time entry inserts a colon, preserves partial typing, and validates on commit', () => {
    assert.deepEqual(parsePsychotherapyTimeEntry('0905'), { hour: '09', minute: '05', value: '09:05' });
    assert.deepEqual(parsePsychotherapyTimeEntry('11'), { hour: '11', minute: '', value: '11' });
    assert.deepEqual(parsePsychotherapyTimeEntry('1100', true), { hour: '11', minute: '00', value: '11:00' });
    assert.deepEqual(parsePsychotherapyTimeEntry('1360', true), { hour: '', minute: '', value: '' });
    assert.equal(formatPsychotherapyTimeEntry('9', '5'), '09:05');
});

test('unchecked fields are omitted while checked fields with no value remain omitted', () => {
    const inclusion = normalizeSoapSessionInformationInclusion({
        client: false,
        dateOfService: true,
        psychotherapyStartTime: true,
        psychotherapyEndTime: false
    });
    const text = formatSoapSessionInformation({
        client: 'Jane Doe',
        dateOfService: 'November 10, 2026',
        psychotherapyStartTime: '10:00 AM',
        psychotherapyEndTime: '10:53 AM'
    }, inclusion);

    assert.equal(text, 'Session Information:\nDate of Service: November 10, 2026\nPsychotherapy Start Time: 10:00 AM');
});

test('empty selections produce no Session Information block', () => {
    const inclusion = Object.fromEntries(SOAP_SESSION_INFORMATION_FIELDS.map(field => [field.key, false]));
    assert.equal(formatSoapSessionInformation({ client: 'Jane Doe' }, inclusion), '');
});

test('collapse readiness requires every included field and ignores unchecked fields', () => {
    const noFieldsIncluded = Object.fromEntries(SOAP_SESSION_INFORMATION_FIELDS.map(field => [field.key, false]));
    assert.equal(areSoapSessionInformationValuesComplete({ client: 'Jane Doe', dateOfService: '11/10/2026' }, {
        ...noFieldsIncluded,
        client: true,
        dateOfService: true,
        actualPsychotherapyMinutes: false
    }), true);
    assert.equal(areSoapSessionInformationValuesComplete({ client: 'Jane Doe' }, {
        ...noFieldsIncluded,
        client: true,
        dateOfService: true
    }), false);
    assert.equal(areSoapSessionInformationValuesComplete({ client: 'Jane Doe' }, {
        ...noFieldsIncluded,
        client: false
    }), false);
});

test('physical location options come from Home and other saved Client Information locations', () => {
    const client = {
        homeAddress: '12 Main St',
        otherTherapyLocations: [{ id: 'work', label: 'Work', address: '400 Office Ave' }],
        physicalLocation: 'Legacy instructions value'
    };
    assert.deepEqual(getClientPhysicalLocations(client), [
        { id: 'home', label: 'Home', address: '12 Main St' },
        { id: 'work', label: 'Work', address: '400 Office Ave' }
    ]);
    assert.deepEqual(resolveSoapPhysicalLocation(client, {}), {
        id: 'home', label: 'Home', address: '12 Main St', text: 'Home: 12 Main St'
    });
    assert.equal(resolveSoapPhysicalLocation(client, { clientPhysicalLocationId: 'work' }).text, 'Work: 400 Office Ave');
});

test('manual travel location overrides saved locations with name and address', () => {
    const selected = resolveSoapPhysicalLocation({ homeAddress: '12 Main St' }, {
        clientPhysicalLocationId: 'custom',
        clientPhysicalLocationName: 'Travel',
        clientPhysicalLocationAddress: '88 Lake Road'
    });
    assert.deepEqual(selected, {
        id: 'custom', label: 'Travel', address: '88 Lake Road', text: 'Travel: 88 Lake Road'
    });
});

test('legacy Instructions location is not consulted unless already snapshotted on the appointment', () => {
    assert.equal(resolveSoapPhysicalLocation({ physicalLocation: 'Albany, NY' }, {}).text, '');
    assert.equal(resolveSoapPhysicalLocation({ physicalLocation: 'Albany, NY' }, {
        clientPhysicalLocationSnapshot: 'Albany, NY'
    }).text, 'Previous Location: Albany, NY');
});

for (const path of ['../index.html', '../src/index.html']) {
    test(`${path} configures Session Information fields in EHR Configuration and keeps the SOAP section compact`, async () => {
        const html = await readFile(new URL(path, import.meta.url), 'utf8');

        assert.match(html, /data-soap-section-key="sessionInformation"/);
        assert.match(html, /Session Information:/);
        assert.match(html, /id="soapPlatformSessionInformationList"/);
        assert.match(html, /SOAP_SESSION_INFORMATION_FIELDS\.forEach\(field =>/);
        assert.match(html, /sessionInfoConfigField/);
        assert.doesNotMatch(html, /renderSessionInformationIncludeCheckbox/);
        assert.doesNotMatch(html, /soap-session-info-checkbox/);

        const sectionStart = html.indexOf('<div class="soap-support-block" data-soap-section-key="sessionInformation">');
        const sectionEnd = html.indexOf('<div class="soap-support-block" data-soap-section-key="diagnosisStatus">', sectionStart);
        const sessionSection = html.slice(sectionStart, sectionEnd);
        assert.equal((sessionSection.match(/renderSoapCopyButton\(/g) || []).length, 1);
        assert.doesNotMatch(sessionSection, /renderSessionInformationIncludeCheckbox|soap-session-info-checkbox/);
        assert.match(sessionSection, /Add'l Ptcpt/);
        assert.match(sessionSection, />Service Date</);
        assert.match(sessionSection, />Ct's Location</);
        assert.doesNotMatch(sessionSection, /Ct's Location:/);
        assert.match(sessionSection, />CPT</);
        assert.equal((sessionSection.match(/soap-session-info-item--inline/g) || []).length, 9);
        const expectedDisplayLabels = [
            '>Client</label>',
            ">Add'l Ptcpt</span>",
            '>Service Date</label>',
            '>Start Time</label>',
            '>End Time</label>',
            '>Duration</label>',
            '>Modality</label>',
            ">Ct's Location</label>",
            '>CPT</label>'
        ];
        const displayLabelPositions = expectedDisplayLabels.map(label => sessionSection.indexOf(label));
        assert.ok(displayLabelPositions.every(position => position >= 0));
        assert.deepEqual(displayLabelPositions, [...displayLabelPositions].sort((left, right) => left - right));
        assert.doesNotMatch(sessionSection, /Additional Participants \/ Interruptions/);
        assert.doesNotMatch(sessionSection, /Psychotherapy Times|soap-session-time-grid|soap-session-time-control/);
        assert.match(sessionSection, /id="soapPsychotherapyStartTimeInput"[^>]*data-session-time-input="start"[^>]*placeholder="__:__"/);
        assert.match(sessionSection, /id="soapPsychotherapyEndTimeInput"[^>]*data-session-time-input="end"[^>]*placeholder="__:__"/);
        assert.doesNotMatch(sessionSection, /data-session-field="(?:start|end)Minute"/);
        assert.match(sessionSection, /id="soapActualPsychotherapyMinutes"[^>]*readonly/);
        assert.match(sessionSection, /data-session-field="startHour" data-session-time-input="start"/);
        assert.match(sessionSection, /data-session-field="endHour" data-session-time-input="end"/);
        assert.match(sessionSection, /Psychotherapy Start Time AM\/PM/);
        assert.match(sessionSection, /Psychotherapy End Time AM\/PM/);
        assert.match(html, /SERVICE_TYPE_CPT_OPTIONS\.find\(option => option\.value === serviceTypeCpt\)\?\.label \|\| serviceTypeCpt/);
        assert.match(html, /\.soap-support-block\[data-soap-section-key="sessionInformation"\]\s*\{[^}]*container-type:\s*inline-size/);
        assert.match(html, /\.soap-session-info-item\s*\{[^}]*grid-template-columns:\s*var\(--soap-session-label-width\) minmax\(0, 1fr\)[^}]*gap:\s*8px[^}]*padding:\s*0[^}]*border:\s*0/);
        assert.match(html, /\.soap-session-information-items \.setting-input:not\(\[type="checkbox"\]\)\s*\{[^}]*height:\s*28px/);
        assert.match(html, /\.soap-session-time-entry\s*\{[^}]*flex:\s*0 0 96px/);
        assert.match(html, /\.soap-session-period\s*\{[^}]*flex:\s*0 0 70px/);
        assert.match(html, /@container \(max-width: 340px\)/);
        assert.match(html, /@container \(max-width: 340px\)\s*\{[^}]*\.soap-session-information-items\s*\{\s*--soap-session-label-width:\s*92px/);
        assert.match(html, /#soapContent\s*\{[^}]*gap:\s*12px/);
        assert.match(html, /#soapContent\s*> \.soap-section,[\s\S]*?#soapContent\s*> \.soap-support-block\s*\{\s*margin:\s*0/);
        assert.doesNotMatch(html, /\.soap-support-block\s*\{[^}]*border:\s*1px solid #0f766e/);
        assert.match(html, /\.soap-header,\s*\.soap-support-header\s*\{[^}]*font-size:\s*0\.95rem[^}]*font-weight:\s*700/);
        assert.match(sessionSection, /id="toggleSoapSessionInformationBtn"/);
        assert.match(sessionSection, /sessionInformationCollapsed/);
        assert.match(html, /data-session-field="clientPhysicalLocationId"/);
        assert.match(html, /Travel \/ Other \(manual override\)/);
        assert.doesNotMatch(html, /id="clientPhysicalLocationInput"/);
        assert.match(html, /physicalLocation: "the client's physical location"/);
        assert.match(html, /resolveSoapPhysicalLocation\(client, sessionFields\)\.text/);
        assert.doesNotMatch(html, /client\.physicalLocation = physicalLocation/);
    });
}
