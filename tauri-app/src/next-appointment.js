const statuses = new Set(['scheduled', 'pending', 'none']);

export function normalizeNextAppointment(value = {}) {
    const input = value && typeof value === 'object' ? value : {};
    return {
        status: statuses.has(input.status) ? input.status : '',
        date: String(input.date || '').trim(),
        time: String(input.time || '').trim(),
        reason: String(input.reason || '').trim()
    };
}

export function isValidNextAppointmentDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;
    const [, year, month, day] = match.map(Number);
    const date = new Date(year, month - 1, day);
    return year >= 1000 && date.getFullYear() === year
        && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isNextAppointmentComplete(value) {
    const next = normalizeNextAppointment(value);
    if (next.status === 'scheduled') {
        return isValidNextAppointmentDate(next.date)
            && (!next.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(next.time));
    }
    if (next.status === 'none') return Boolean(next.reason);
    return next.status === 'pending';
}

export function formatNextAppointmentDate(date, time = '') {
    if (!isValidNextAppointmentDate(date)) return '';
    const [year, month, day] = date.split('-').map(Number);
    const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1];
    const dateText = `${monthName} ${day}, ${year}`;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return dateText;
    const [hour, minute] = time.split(':').map(Number);
    return `${dateText} at ${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatNextAppointmentSummary(value) {
    const next = normalizeNextAppointment(value);
    if (!isNextAppointmentComplete(next)) return 'Not documented';
    if (next.status === 'scheduled') return formatNextAppointmentDate(next.date, next.time);
    return next.status === 'pending' ? 'Pending scheduling' : 'No follow-up planned';
}

export function getNextAppointmentBankDisplay(value) {
    const next = normalizeNextAppointment(value);
    if (next.status !== 'scheduled' || !isNextAppointmentComplete(next)) return null;
    return {
        date: formatNextAppointmentDate(next.date),
        dateTime: next.time ? `${next.date}T${next.time}` : next.date,
        tooltip: formatNextAppointmentDate(next.date, next.time)
    };
}

export function formatNextAppointmentPlan(value) {
    const next = normalizeNextAppointment(value);
    if (!isNextAppointmentComplete(next)) return '';
    if (next.status === 'scheduled') return `Next session is scheduled for ${formatNextAppointmentDate(next.date, next.time)}.`;
    if (next.status === 'pending') return 'Follow-up scheduling is pending.';
    return `No follow-up is planned. ${next.reason}`;
}

export function getLatestNextAppointmentSource(client) {
    return (Array.isArray(client?.appointments) ? client.appointments : [])
        .map((appointment, index) => ({ appointment, index, timestamp: Date.parse(appointment?.date) || 0 }))
        .filter(({ appointment }) => appointment?.nextAppointment && typeof appointment.nextAppointment === 'object')
        .sort((a, b) => b.timestamp - a.timestamp || b.index - a.index)[0]?.appointment || null;
}

export function getClientNextAppointment(client) {
    const source = getLatestNextAppointmentSource(client);
    const override = client?.nextAppointmentScheduleOverride;
    const value = override && String(override.sourceAppointmentId || '') === String(source?.id || '')
        && isNextAppointmentComplete(override) ? override : source?.nextAppointment;
    return normalizeNextAppointment(value);
}

export function getNextAppointmentBucket(value, now = new Date()) {
    const next = normalizeNextAppointment(value);
    if (!isNextAppointmentComplete(next)) return 'undocumented';
    if (next.status === 'pending') return 'pending';
    if (next.status === 'none') return 'none';
    const [year, month, day] = next.date.split('-').map(Number);
    const [hour, minute] = next.time ? next.time.split(':').map(Number) : [23, 59];
    const scheduled = new Date(year, month - 1, day, hour, minute, 59, 999);
    return scheduled < now ? 'past-due' : 'upcoming';
}

export function updateDocumentedNextAppointmentPlan(plan, previousText, value) {
    const currentPlan = String(plan || '');
    const replacement = formatNextAppointmentPlan(value);
    if (!previousText || !replacement) return { plan: currentPlan, generatedText: previousText || '' };
    const lines = currentPlan.split('\n');
    const index = lines.findIndex(line => line.trim() === previousText.trim());
    if (index < 0) return { plan: currentPlan, generatedText: previousText };
    const generatedText = '• ' + replacement;
    lines[index] = generatedText;
    return { plan: lines.join('\n'), generatedText };
}

export function getLocalAppointmentDate(dayOffset = 0, now = new Date()) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
}

// Keep the scheduled slot used to add each client so later follow-up edits do
// not change the order of sessions already queued.
export function addDatedAppointmentsToSessionQueue(existingIds, clients, targetDate, existingSlots = {}) {
    const original = Array.isArray(existingIds) ? existingIds : [];
    const previousSlots = existingSlots && typeof existingSlots === 'object' && !Array.isArray(existingSlots)
        ? existingSlots : {};
    const clientList = Array.isArray(clients) ? clients : [];
    const unchanged = () => ({
        ids: [...original], slots: { ...previousSlots }, addedCount: 0, alreadyQueuedCount: 0, changed: false
    });
    if (!isValidNextAppointmentDate(targetDate)) return unchanged();
    const byId = new Map(clientList.filter(client => client?.id).map(client => [client.id, client]));
    const scheduled = new Map();
    for (const [id, client] of byId) {
        const next = getClientNextAppointment(client);
        if (next.status === 'scheduled' && isNextAppointmentComplete(next)) scheduled.set(id, next);
    }
    const matchingIds = [...scheduled].filter(([, next]) => next.date === targetDate).map(([id]) => id);
    if (!matchingIds.length) return unchanged();
    const queued = new Set(original);
    const addedIds = matchingIds.filter(id => !queued.has(id));
    const ids = [...new Set([...original, ...addedIds])];
    const slots = new Map();
    for (const id of ids) {
        const saved = previousSlots[id];
        const savedSlot = saved && { status: 'scheduled', date: saved.date, time: saved.time };
        const next = savedSlot && isNextAppointmentComplete(savedSlot) ? savedSlot : scheduled.get(id);
        if (next) slots.set(id, { date: next.date, time: next.time || '' });
    }
    const position = new Map(ids.map((id, index) => [id, index]));
    ids.sort((left, right) => {
        const a = slots.get(left);
        const b = slots.get(right);
        if (!a || !b) return a ? -1 : b ? 1 : position.get(left) - position.get(right);
        return a.date.localeCompare(b.date)
            || (a.time || '99:99').localeCompare(b.time || '99:99')
            || position.get(left) - position.get(right);
    });
    const slotsChanged = Object.keys(previousSlots).length !== slots.size || [...slots].some(([id, slot]) =>
        previousSlots[id]?.date !== slot.date || (previousSlots[id]?.time || '') !== slot.time
    );
    return {
        ids, slots: Object.fromEntries(slots), addedCount: addedIds.length,
        alreadyQueuedCount: matchingIds.length - addedIds.length,
        changed: slotsChanged || ids.length !== original.length || ids.some((id, index) => id !== original[index])
    };
}
