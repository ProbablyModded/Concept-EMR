import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { getPsychotherapyMinutes, parsePsychotherapyTimeEntry } from '../src/soap-session-information.js';

const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
const extract = (start, end) => {
    const from = html.indexOf(start);
    const to = html.indexOf(end, from);
    assert.ok(from >= 0 && to > from);
    return html.slice(from, to);
};

test('intake time inputs use the same delegated save handler as other intake fields', () => {
    assert.match(html, /class="setting-input intake-session-field soap-session-time-entry intake-session-time-entry"/);
    assert.match(html, /intakeSessionInformationContainerEl\.addEventListener\('input'[\s\S]*?saveIntakeSessionInformationField\(e.target, 'input'\)/);
    assert.match(html, /const saveIntakeBeforeNavigation[\s\S]*?saveDataToLocalStorage\(\)/);
});

test('intake time edits persist, calculate duration and survive rendering from stored fields', () => {
    const session = { id: 'intake', createdAt: '2026-12-03', sessionInformation: { startPeriod: 'AM', endPeriod: 'AM' } };
    const duration = { value: '' };
    let dirty = 0;
    const context = {
        selectedClientId: 'client', selectedIntakeId: 'intake',
        findClient: () => ({}), findIntakeSession: () => session,
        getAppointmentDateInputValue: () => '2026-12-03',
        getPsychotherapyMinutes, parsePsychotherapyTimeEntry,
        updateIntakeSessionPeriodToggle: () => {},
        markDirty: () => dirty++,
        updateIntakeNoteCompletion: () => {},
        intakeSessionInformationContainerEl: { querySelector: () => duration },
        intakeDurationWarningShown: new Map(), getAppointmentTaskKey: () => 'key', alert: () => {}
    };
    const source = extract('            const updateIntakeSessionEndPeriod =', '            const saveIntakeSessionDate =')
        + extract('            const getIntakeSessionInformationFields =', '            const getIntakeSessionInformationValues =')
        + '\n({ saveIntakeSessionInformationField, getIntakeSessionInformationFields });';
    const handlers = runInNewContext(source, context);
    const enter = (part, value, eventType = 'change') => {
        const input = { value, dataset: { intakeSessionField: part + 'Hour', intakeSessionTimeInput: part } };
        handlers.saveIntakeSessionInformationField(input, eventType);
        return input.value;
    };
    assert.equal(enter('start', '1130a'), '11:30');
    assert.equal(enter('end', '1230p'), '12:30');
    assert.equal(duration.value, '60 minutes');
    assert.ok(dirty >= 2);
    const saved = JSON.parse(JSON.stringify(session));
    const restored = handlers.getIntakeSessionInformationFields(saved);
    assert.equal(restored.startHour, '11');
    assert.equal(restored.startMinute, '30');
    assert.equal(restored.endPeriod, 'PM');
    assert.equal(getPsychotherapyMinutes(restored), 60);
});

test('duration handles noon, midnight and incomplete or invalid entries', () => {
    assert.equal(getPsychotherapyMinutes({ startHour: '11', startMinute: '45', startPeriod: 'PM', endHour: '12', endMinute: '15', endPeriod: 'AM' }), 30);
    assert.equal(getPsychotherapyMinutes({ startHour: '12', startMinute: '00', startPeriod: 'AM', endHour: '1', endMinute: '00', endPeriod: 'AM' }), 60);
    assert.equal(getPsychotherapyMinutes({ startHour: '11', startMinute: '3', startPeriod: 'AM', endHour: '12', endMinute: '00', endPeriod: 'PM' }), null);
    assert.equal(getPsychotherapyMinutes({ startHour: '13', startMinute: '00', startPeriod: 'AM', endHour: '12', endMinute: '00', endPeriod: 'PM' }), null);
});
