export const SOAP_SESSION_INFORMATION_FIELDS = [
    { key: 'client', label: 'Client', displayLabel: 'Client', documentationLabel: 'Client' },
    { key: 'additionalParticipants', label: 'Additional Participants', displayLabel: "Add'l Ptcpt", documentationLabel: 'Additional Participants' },
    { key: 'dateOfService', label: 'Date of Service', displayLabel: 'Service Date', documentationLabel: 'Date of Service' },
    { key: 'psychotherapyStartTime', label: 'Psychotherapy Start Time', displayLabel: 'Start Time', documentationLabel: 'Psychotherapy Start Time' },
    { key: 'psychotherapyEndTime', label: 'Psychotherapy End Time', displayLabel: 'End Time', documentationLabel: 'Psychotherapy End Time' },
    { key: 'actualPsychotherapyMinutes', label: 'Actual Time of Psychotherapy', displayLabel: 'Duration', documentationLabel: 'Actual Time of Psychotherapy' },
    { key: 'modality', label: 'Modality', displayLabel: 'Modality', documentationLabel: 'Modality' },
    { key: 'clientPhysicalLocation', label: "Client's Location", displayLabel: "Ct's Location", documentationLabel: "Client's Location" },
    { key: 'serviceTypeCpt', label: 'CPT Code', displayLabel: 'CPT', documentationLabel: 'CPT Code' }
];

export const DEFAULT_SOAP_SESSION_INFORMATION_INCLUSION = Object.freeze(
    SOAP_SESSION_INFORMATION_FIELDS.reduce((result, field) => {
        result[field.key] = true;
        return result;
    }, {})
);

export const SOAP_SESSION_INFORMATION_LEGACY_SECTION_TO_FIELD = Object.freeze({
    client: 'client',
    additionalParticipants: 'additionalParticipants',
    dateOfService: 'dateOfService',
    psychotherapyStartTime: 'psychotherapyStartTime',
    psychotherapyEndTime: 'psychotherapyEndTime',
    actualPsychotherapyMinutes: 'actualPsychotherapyMinutes',
    modality: 'modality',
    clientPhysicalLocation: 'clientPhysicalLocation',
    serviceTypeCpt: 'serviceTypeCpt'
});

export const normalizeSoapSessionInformationInclusion = (saved, defaults = DEFAULT_SOAP_SESSION_INFORMATION_INCLUSION) => {
    const savedRecord = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    const defaultRecord = defaults && typeof defaults === 'object' ? defaults : {};
    return SOAP_SESSION_INFORMATION_FIELDS.reduce((result, field) => {
        const fallback = Object.prototype.hasOwnProperty.call(defaultRecord, field.key)
            ? defaultRecord[field.key] !== false
            : true;
        result[field.key] = Object.prototype.hasOwnProperty.call(savedRecord, field.key)
            ? savedRecord[field.key] !== false
            : fallback;
        return result;
    }, {});
};

export const areSoapSessionInformationValuesComplete = (values = {}, included = DEFAULT_SOAP_SESSION_INFORMATION_INCLUSION) => {
    const selection = normalizeSoapSessionInformationInclusion(included);
    const requiredFields = SOAP_SESSION_INFORMATION_FIELDS.filter(field => selection[field.key]);
    return requiredFields.length > 0 && requiredFields.every(field => String(values[field.key] ?? '').trim().length > 0);
};

export const formatSoapSessionInformation = (values = {}, included = DEFAULT_SOAP_SESSION_INFORMATION_INCLUSION) => {
    const selection = normalizeSoapSessionInformationInclusion(included);
    const lines = SOAP_SESSION_INFORMATION_FIELDS
        .filter(field => selection[field.key])
        .map(field => {
            const value = String(values[field.key] ?? '').trim();
            return value ? `${field.documentationLabel || field.label}: ${value}` : '';
        })
        .filter(Boolean);
    return lines.length ? `Session Information:\n${lines.join('\n')}` : '';
};

export const formatSoapDateForDocumentation = value => {
    const text = String(value ?? '').trim();
    const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const usMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const match = isoMatch
        ? { month: isoMatch[2], day: isoMatch[3], year: isoMatch[1] }
        : usMatch
            ? { month: usMatch[1], day: usMatch[2], year: usMatch[3] }
            : null;
    return match
        ? `${String(match.month).padStart(2, '0')}/${String(match.day).padStart(2, '0')}/${match.year}`
        : text;
};

export const formatPsychotherapyTimeEntry = (hour, minute, preserveHourWidth = false) => {
    const parsedHour = String(hour ?? '').replace(/\D/g, '').slice(0, 2);
    const parsedMinute = String(minute ?? '').replace(/\D/g, '').slice(0, 2);
    if (!parsedHour && !parsedMinute) return '';
    const hourText = parsedHour
        ? (preserveHourWidth ? parsedHour : parsedHour.padStart(2, '0'))
        : '';
    const minuteText = parsedMinute ? parsedMinute.padStart(2, '0') : '';
    if (!hourText) return `:${minuteText}`;
    return minuteText ? `${hourText}:${minuteText}` : hourText;
};

export const parsePsychotherapyTimeEntry = (value, commit = false) => {
    let text = String(value ?? '').trim();
    let period;
    const periodMatch = text.match(/([ap])(?:\.?\s*m)?\.?\s*$/i);
    if (periodMatch) {
        period = periodMatch[1].toUpperCase() === 'P' ? 'PM' : 'AM';
        text = text.slice(0, periodMatch.index).trim();
    }

    const colonIndex = text.indexOf(':');
    const hasColon = colonIndex >= 0;
    let hour = '';
    let minute = '';
    let rawDigits = '';
    if (hasColon) {
        const timeParts = text.split(':');
        if (timeParts.length === 2) {
            hour = timeParts[0].replace(/\D/g, '').slice(0, 2);
            minute = timeParts[1].replace(/\D/g, '').slice(0, 2);
        }
    } else {
        rawDigits = text.replace(/\D/g, '').slice(0, 4);
        if (rawDigits.length <= 2) {
            hour = rawDigits;
        } else if (rawDigits.length === 3) {
            // Three digits use the familiar HMM shorthand (115 -> 1:15).
            hour = rawDigits.slice(0, 1);
            minute = rawDigits.slice(1, 3);
        } else {
            // Four digits use HHMM so 1137 -> 11:37 and 0234 -> 02:34.
            hour = rawDigits.slice(0, 2);
            minute = rawDigits.slice(2, 4);
        }
    }

    if (commit || (period && hour && !minute)) {
        if (hour && !minute) minute = '00';
        const parsedHour = Number.parseInt(hour, 10);
        const parsedMinute = Number.parseInt(minute, 10);
        hour = hour && Number.isInteger(parsedHour) && parsedHour >= 1 && parsedHour <= 12
            ? (hour.length === 1 ? String(parsedHour) : String(parsedHour).padStart(2, '0'))
            : '';
        minute = minute && Number.isInteger(parsedMinute) && parsedMinute >= 0 && parsedMinute <= 59
            ? String(parsedMinute).padStart(2, '0')
            : '';
        if (!hour || !minute) {
            hour = '';
            minute = '';
        }
    }

    const preserveHourWidth = hour.length === 1;
    const formattedValue = !commit && !period && !hasColon && rawDigits.length === 3
        ? rawDigits
        : hasColon && hour && !minute && !commit && !period
            ? `${hour}:`
            : hasColon && hour && minute.length === 1 && !commit && !period
                ? `${hour}:${minute}`
                : formatPsychotherapyTimeEntry(hour, minute, preserveHourWidth);
    return {
        hour,
        minute,
        value: formattedValue,
        ...(period ? { period } : {}),
        ...(preserveHourWidth ? { preserveHourWidth: true } : {})
    };
};

export const getClientPhysicalLocations = client => {
    const locations = [];
    const homeAddress = String(client?.homeAddress || '').trim();
    if (homeAddress) locations.push({ id: 'home', label: 'Home', address: homeAddress });

    const seenIds = new Set(locations.map(location => location.id));
    (Array.isArray(client?.otherTherapyLocations) ? client.otherTherapyLocations : []).forEach((location, index) => {
        const address = String(location?.address || '').trim();
        if (!address) return;
        let id = String(location?.id || `other-${index + 1}`).trim();
        if (!id || seenIds.has(id)) id = `other-${index + 1}`;
        while (seenIds.has(id)) id = `${id}-${index + 1}`;
        seenIds.add(id);
        locations.push({
            id,
            label: String(location?.label || '').trim() || 'Other',
            address
        });
    });
    return locations;
};

const formatLocation = (label, address) => {
    const name = String(label || '').trim();
    const place = String(address || '').trim();
    return name && place ? `${name}: ${place}` : '';
};

export const resolveSoapPhysicalLocation = (client, sessionFields = {}) => {
    const locations = getClientPhysicalLocations(client);
    const savedId = String(sessionFields.clientPhysicalLocationId || '').trim();
    const legacySnapshot = String(sessionFields.clientPhysicalLocationSnapshot || '').trim();

    if (savedId === 'custom') {
        const label = String(sessionFields.clientPhysicalLocationName || '').trim()
            || (legacySnapshot ? 'Previous Location' : 'Travel / Other');
        const address = String(sessionFields.clientPhysicalLocationAddress || '').trim() || legacySnapshot;
        return { id: 'custom', label, address, text: formatLocation(label, address) };
    }

    if (savedId) {
        const selected = locations.find(location => location.id === savedId);
        if (selected) return { ...selected, text: formatLocation(selected.label, selected.address) };
        if (legacySnapshot) {
            const label = String(sessionFields.clientPhysicalLocationName || '').trim() || 'Previous Location';
            const address = String(sessionFields.clientPhysicalLocationAddress || '').trim() || legacySnapshot;
            return { id: 'custom', label, address, text: formatLocation(label, address) };
        }
    }

    if (legacySnapshot) {
        const label = String(sessionFields.clientPhysicalLocationName || '').trim() || 'Previous Location';
        const address = String(sessionFields.clientPhysicalLocationAddress || '').trim() || legacySnapshot;
        return { id: 'custom', label, address, text: formatLocation(label, address) };
    }

    const defaultLocation = locations.find(location => location.id === 'home') || locations[0];
    return defaultLocation
        ? { ...defaultLocation, text: formatLocation(defaultLocation.label, defaultLocation.address) }
        : { id: '', label: '', address: '', text: '' };
};


export const getPsychotherapyMinutes = fields => {
    const parsePart = (value, pattern) => {
        const text = String(value ?? '');
        return pattern.test(text) ? Number(text) : NaN;
    };
    const hourPattern = /^\d{1,2}$/;
    const minutePattern = /^\d{2}$/;
    const startHour = parsePart(fields?.startHour, hourPattern);
    const startMinute = parsePart(fields?.startMinute, minutePattern);
    const endHour = parsePart(fields?.endHour, hourPattern);
    const endMinute = parsePart(fields?.endMinute, minutePattern);
    const valid = (hour, minute) => hour >= 1 && hour <= 12 && minute >= 0 && minute <= 59;
    if (!valid(startHour, startMinute) || !valid(endHour, endMinute)
        || !['AM', 'PM'].includes(fields?.startPeriod) || !['AM', 'PM'].includes(fields?.endPeriod)) return null;
    const toMinutes = (hour, minute, period) => ((hour % 12) + (period === 'PM' ? 12 : 0)) * 60 + minute;
    const duration = toMinutes(endHour, endMinute, fields.endPeriod) - toMinutes(startHour, startMinute, fields.startPeriod);
    return duration < 0 ? duration + 24 * 60 : duration;
};
