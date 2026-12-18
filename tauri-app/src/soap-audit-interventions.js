// Both SOAP formats can contain the clinician's documented interventions.
export function getSoapAuditInterventionText(soap = {}) {
    return [soap.interventions, soap.interventionsAndPurpose]
        .filter(value => typeof value === 'string')
        .map(value => value.trim())
        .filter(value => value && !/^(?:[•*-]\s*)?(?:none|n\/a|no interventions(?: identified| documented| provided)?)[.!]?\s*$/i.test(value))
        .join('\n');
}

export function hasDocumentedSoapInterventions(soap) {
    return getSoapAuditInterventionText(soap).length >= 12;
}
