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
