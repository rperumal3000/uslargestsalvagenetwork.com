/** Shared request contract. Pricing and trial terms are owned by the server. */
export const PRICE_PER_ACTIVE_USER = 30;
export const TRIAL_MONTHS = 2;
// A request batch limit, never a limit on the number of teams a company may own.
export const MAX_SALES_TEAMS = 100;
export type SalesTeamRequest = { name: string; email: string; users: number };
export type Registration = {
  requestId: string;
  businessName: string; city: string; state: string; country: 'US' | 'CA';
  contactName: string; email: string; phone: string;
  relationship: 'owner' | 'authorized-representative';
  businessWebsite: string; yardAddress: string; teams: SalesTeamRequest[]; consent: boolean;
};
export class RegistrationError extends Error {}
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function string(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new RegistrationError(`${label} is required.`);
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max || /[\u0000-\u001f\u007f]/.test(normalized))
    throw new RegistrationError(`${label} must contain ${min}–${max} characters.`);
  return normalized;
}
function email(value: unknown, label: string): string {
  const result = string(value, label, 3, 254).toLowerCase();
  if (!emailPattern.test(result)) throw new RegistrationError(`${label} must be a valid email address.`);
  return result;
}
export function validateRegistration(value: unknown): Registration {
  if (!object(value)) throw new RegistrationError('Invalid registration request.');
  const allowed = new Set(['requestId','businessName','city','state','country','contactName','email','phone','relationship','businessWebsite','yardAddress','teams','consent','websiteTrap','turnstileToken']);
  if (Object.keys(value).some(key => !allowed.has(key))) throw new RegistrationError('Unexpected registration field.');
  if (typeof value.requestId !== 'string' || !/^[a-f0-9]{32}$/.test(value.requestId)) throw new RegistrationError('Invalid registration reference.');
  const contactEmail = email(value.email, 'Business contact email');
  if (!['US','CA'].includes(String(value.country))) throw new RegistrationError('Choose United States or Canada.');
  if (!['owner','authorized-representative'].includes(String(value.relationship))) throw new RegistrationError('An authorized business contact is required.');
  if (value.consent !== true) throw new RegistrationError('Confirm your authorization and the separate team billing terms.');
  if (!Array.isArray(value.teams) || value.teams.length < 1 || value.teams.length > MAX_SALES_TEAMS)
    throw new RegistrationError(`Add between 1 and ${MAX_SALES_TEAMS} sales teams.`);
  const names = new Set<string>();
  const teams = value.teams.map((team, index) => {
    if (!object(team) || Object.keys(team).some(key => !['name','email','users'].includes(key))) throw new RegistrationError(`Team ${index + 1} is invalid.`);
    const name = string(team.name, `Team ${index + 1} name`, 2, 60).replace(/\s+/g, ' ');
    if (names.has(name.toLowerCase())) throw new RegistrationError('Give each sales team a different name.');
    names.add(name.toLowerCase());
    if (typeof team.users !== 'number' || !Number.isSafeInteger(team.users) || team.users < 1 || team.users > 500)
      throw new RegistrationError(`Team ${index + 1} needs between 1 and 500 expected active users.`);
    return { name, email: team.email === '' || team.email === undefined ? contactEmail : email(team.email, `Team ${index + 1} email`), users: team.users };
  });
  const businessWebsite = string(value.businessWebsite ?? '', 'Business website', 0, 500);
  if (businessWebsite) {
    let url: URL;
    try { url = new URL(businessWebsite); } catch { throw new RegistrationError('Enter a complete business website URL.'); }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new RegistrationError('Business website must use HTTP or HTTPS.');
  }
  return { requestId: value.requestId, businessName: string(value.businessName, 'Legal business name', 2, 200), city: string(value.city, 'City', 2, 100),
    state: string(value.state, 'State / province', 2, 100), country: value.country as Registration['country'],
    contactName: string(value.contactName, 'Business contact name', 2, 200), email: contactEmail,
    phone: string(value.phone, 'Business contact phone', 7, 50), relationship: value.relationship as Registration['relationship'],
    businessWebsite, yardAddress: string(value.yardAddress ?? '', 'Yard address', 0, 500), teams, consent: true };
}
export function registrationSummary(registration: Registration) {
  const teams = registration.teams.map(team => ({ ...team, estimatedMonthly: team.users * PRICE_PER_ACTIVE_USER }));
  return { teams, subscriptionCount: teams.length, totalUsers: teams.reduce((sum, team) => sum + team.users, 0),
    estimatedMonthly: teams.reduce((sum, team) => sum + team.estimatedMonthly, 0), currency: 'USD', trialMonths: TRIAL_MONTHS };
}
