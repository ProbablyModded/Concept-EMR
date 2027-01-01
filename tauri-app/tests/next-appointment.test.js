import test from 'node:test';
import assert from 'node:assert/strict';
import {
    isValidNextAppointmentDate, isNextAppointmentComplete, formatNextAppointmentDate,
    formatNextAppointmentPlan, formatNextAppointmentSummary, getClientNextAppointment,
    getNextAppointmentBucket
} from '../src/next-appointment.js';

test('follow-up documentation requires a status and the corresponding details', () => {
    assert.equal(isNextAppointmentComplete({}), false);
    assert.equal(isNextAppointmentComplete({ status: 'scheduled', date: '2026-02-30' }), false);
    assert.equal(isNextAppointmentComplete({ status: 'scheduled', date: '2026-10-23', time: '25:00' }), false);
    assert.equal(isNextAppointmentComplete({ status: 'scheduled', date: '2026-10-23' }), true);
    assert.equal(isNextAppointmentComplete({ status: 'pending' }), true);
    assert.equal(isNextAppointmentComplete({ status: 'none', reason: '  ' }), false);
    assert.equal(isNextAppointmentComplete({ status: 'none', reason: 'Transferred care.' }), true);
    assert.equal(isValidNextAppointmentDate('2028-02-29'), true);
});

test('formats follow-up for the bank and the plan', () => {
    const next = { status: 'scheduled', date: '2026-10-23', time: '14:05' };
    assert.equal(formatNextAppointmentDate(next.date, next.time), 'Oct 23, 2026 at 2:05 PM');
    assert.equal(formatNextAppointmentSummary(next), 'Oct 23, 2026 at 2:05 PM');
    assert.equal(formatNextAppointmentPlan(next), 'Next session is scheduled for Oct 23, 2026 at 2:05 PM.');
    assert.equal(formatNextAppointmentPlan({ status: 'pending' }), 'Follow-up scheduling is pending.');
    assert.equal(formatNextAppointmentPlan({ status: 'none', reason: 'Transferred care.' }), 'No follow-up is planned. Transferred care.');
});

test('schedule edits preserve session documentation and apply only to their source', () => {
    const client = {
        appointments: [
            { id: 'old', date: '2026-10-01', nextAppointment: { status: 'pending' } },
            { id: 'latest', date: '2026-10-16', nextAppointment: { status: 'scheduled', date: '2026-10-23' } }
        ],
        nextAppointmentScheduleOverride: { sourceAppointmentId: 'latest', status: 'scheduled', date: '2026-10-24' }
    };
    assert.equal(getClientNextAppointment(client).date, '2026-10-24');
    assert.equal(client.appointments[1].nextAppointment.date, '2026-10-23');
    client.appointments.push({ id: 'new', date: '2026-10-25', nextAppointment: { status: 'pending' } });
    assert.equal(getClientNextAppointment(client).status, 'pending');
    client.appointments[2].nextAppointment = { status: 'scheduled', date: '' };
    assert.equal(formatNextAppointmentSummary(getClientNextAppointment(client)), 'Not documented');
    client.appointments[2].nextAppointment = { status: '', date: '', time: '', reason: '' };
    assert.equal(formatNextAppointmentSummary(getClientNextAppointment(client)), 'Not documented');
});

test('schedule filters distinguish upcoming, past due and pending', () => {
    const now = new Date(2026, 9, 23, 12, 0);
    assert.equal(getNextAppointmentBucket({ status: 'scheduled', date: '2026-10-23', time: '14:00' }, now), 'upcoming');
    assert.equal(getNextAppointmentBucket({ status: 'scheduled', date: '2026-10-23', time: '10:00' }, now), 'past-due');
    assert.equal(getNextAppointmentBucket({ status: 'scheduled', date: '2026-10-23' }, now), 'upcoming');
    assert.equal(getNextAppointmentBucket({ status: 'pending' }, now), 'pending');
    assert.equal(getNextAppointmentBucket({ status: 'none', reason: 'Discharged.' }, now), 'none');
});

test('corrects only the generated follow-up line in an existing plan', async () => {
    const { updateDocumentedNextAppointmentPlan } = await import('../src/next-appointment.js');
    const previous = '• Follow-up scheduling is pending.';
    const plan = '• Continue treatment.\n' + previous;
    const next = { status: 'scheduled', date: '2026-10-23', time: '14:05' };
    const updated = updateDocumentedNextAppointmentPlan(plan, previous, next);
    assert.equal(updated.plan, '• Continue treatment.\n• Next session is scheduled for Oct 23, 2026 at 2:05 PM.');
    assert.equal(updateDocumentedNextAppointmentPlan(plan, previous, { status: 'scheduled' }).plan, plan);
    assert.equal(updateDocumentedNextAppointmentPlan('• Manually revised plan.', previous, next).plan, '• Manually revised plan.');
});

test('client banks show only the date and reserve the time for the tooltip', async () => {
    const { getNextAppointmentBankDisplay } = await import('../src/next-appointment.js');
    assert.deepEqual(getNextAppointmentBankDisplay({ status: 'scheduled', date: '2026-10-23', time: '14:05' }), {
        date: 'Oct 23, 2026',
        dateTime: '2026-10-23T14:05',
        tooltip: 'Oct 23, 2026 at 2:05 PM'
    });
    assert.deepEqual(getNextAppointmentBankDisplay({ status: 'scheduled', date: '2026-10-23' }), {
        date: 'Oct 23, 2026',
        dateTime: '2026-10-23',
        tooltip: 'Oct 23, 2026'
    });
    assert.equal(getNextAppointmentBankDisplay({ status: 'pending' }), null);
    assert.equal(getNextAppointmentBankDisplay({ status: 'scheduled', date: '2026-02-30' }), null);
    assert.equal(getNextAppointmentBankDisplay({ status: 'none', reason: 'Care transferred.' }), null);
});

test('adds appointments for a local calendar day in time order without duplicates', async () => {
    const { getLocalAppointmentDate, addDatedAppointmentsToSessionQueue } = await import('../src/next-appointment.js');
    const now = new Date(2026, 11, 31, 23, 30);
    assert.equal(getLocalAppointmentDate(0, now), '2026-12-31');
    assert.equal(getLocalAppointmentDate(1, now), '2027-01-01');
    const client = (id, date, time, status = 'scheduled') => ({
        id, appointments: [{ id: 'session-' + id, date: '2026-12-01', nextAppointment: { status, date, time } }]
    });
    const clients = [
        client('late', '2026-12-31', '16:00'),
        client('early', '2026-12-31', '09:00'),
        client('untimed', '2026-12-31', ''),
        client('tomorrow', '2027-01-01', '08:00'),
        client('pending', '2026-12-31', '10:00', 'pending'),
        { id: 'manual', appointments: [] }
    ];
    const first = addDatedAppointmentsToSessionQueue(['manual', 'late'], clients, getLocalAppointmentDate(0, now));
    assert.deepEqual(first.ids, ['early', 'late', 'untimed', 'manual']);
    assert.equal(first.addedCount, 2);
    assert.equal(first.alreadyQueuedCount, 1);
    assert.equal(first.changed, true);
    const second = addDatedAppointmentsToSessionQueue(first.ids, clients, getLocalAppointmentDate(1, now), first.slots);
    assert.deepEqual(second.ids, ['early', 'late', 'untimed', 'tomorrow', 'manual']);
    assert.equal(second.addedCount, 1);
    const repeated = addDatedAppointmentsToSessionQueue(second.ids, clients, getLocalAppointmentDate(1, now), second.slots);
    assert.equal(repeated.addedCount, 0);
    assert.equal(repeated.alreadyQueuedCount, 1);
    assert.equal(repeated.changed, false);
});

test('queue additions use the current schedule override and leave the queue alone when no dates match', async () => {
    const { addDatedAppointmentsToSessionQueue } = await import('../src/next-appointment.js');
    const clients = [{
        id: 'client', appointments: [{ id: 'session', date: '2026-10-01', nextAppointment: { status: 'scheduled', date: '2026-10-02', time: '10:00' } }],
        nextAppointmentScheduleOverride: { sourceAppointmentId: 'session', status: 'scheduled', date: '2026-10-03', time: '11:00' }
    }];
    assert.deepEqual(addDatedAppointmentsToSessionQueue(['manual'], clients, '2026-10-02'), {
        ids: ['manual'], slots: {}, addedCount: 0, alreadyQueuedCount: 0, changed: false
    });
    assert.deepEqual(addDatedAppointmentsToSessionQueue(['manual'], clients, '2026-10-03').ids, ['client', 'manual']);
});

test('queued slots keep their time order when a client later documents a different follow-up', async () => {
    const { addDatedAppointmentsToSessionQueue } = await import('../src/next-appointment.js');
    const clients = [
        { id: 'a', appointments: [{ id: 'a1', date: '2026-10-01', nextAppointment: { status: 'scheduled', date: '2026-10-02', time: '09:00' } }] },
        { id: 'b', appointments: [{ id: 'b1', date: '2026-10-01', nextAppointment: { status: 'scheduled', date: '2026-10-02', time: '10:00' } }] },
        { id: 'c', appointments: [{ id: 'c1', date: '2026-10-01', nextAppointment: { status: 'scheduled', date: '2026-10-03', time: '08:00' } }] }
    ];
    const first = addDatedAppointmentsToSessionQueue([], clients, '2026-10-02');
    clients[0].appointments.push({ id: 'a2', date: '2026-10-02', nextAppointment: { status: 'scheduled', date: '2026-10-10', time: '12:00' } });
    const second = addDatedAppointmentsToSessionQueue(first.ids, clients, '2026-10-03', first.slots);
    assert.deepEqual(second.ids, ['a', 'b', 'c']);
    assert.deepEqual(second.slots.a, { date: '2026-10-02', time: '09:00' });
});
