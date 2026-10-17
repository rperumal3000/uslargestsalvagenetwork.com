import React, { useId, useRef, useState } from 'react';
import { QuoteTurnstile, turnstileSiteKey } from './QuoteLeadForm';
import { MAX_SALES_TEAMS, PRICE_PER_ACTIVE_USER, TRIAL_MONTHS, validateRegistration, registrationSummary } from '../shared/salvagepilot-registration';
import type { SalesTeamRequest } from '../shared/salvagepilot-registration';

const emptyBusiness = { businessName: '', city: '', state: '', country: 'US', contactName: '', email: '', phone: '',
  relationship: 'owner', businessWebsite: '', yardAddress: '', websiteTrap: '' };
type TeamDraft = SalesTeamRequest & { id: number };
type Receipt = ReturnType<typeof registrationSummary> & { registrationId: string };
const usd = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);

export function SalvagePilotRegistrationForm() {
  const formId = useId();
  const nextTeamId = useRef(2);
  const [requestId, setRequestId] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join(''));
  const [business, setBusiness] = useState(emptyBusiness);
  const [teams, setTeams] = useState<TeamDraft[]>([{ id: 1, name: 'Sales 1', email: '', users: 1 }]);
  const [consent, setConsent] = useState(false);
  const [securityToken, setSecurityToken] = useState('');
  const [verificationVersion, setVerificationVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const updateBusiness = (name: keyof typeof emptyBusiness, value: string) => setBusiness(current => ({ ...current, [name]: value }));
  function addTeam() {
    if (teams.length >= MAX_SALES_TEAMS) return;
    const id = nextTeamId.current++;
    setTeams(current => [...current, { id, name: `Sales ${id}`, email: '', users: 1 }]);
  }
  function updateTeam(id: number, field: keyof SalesTeamRequest, value: string | number) {
    setTeams(current => current.map(team => team.id === id ? { ...team, [field]: value } : team));
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    let registration;
    try {
      registration = validateRegistration({ requestId, ...business, teams: teams.map(({ id: _id, ...team }) => team), consent });
    } catch (err) { setError(err instanceof Error ? err.message : 'Check your registration details.'); return; }
    if (turnstileSiteKey && !securityToken) { setError('Complete security verification.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/salvagepilot-registration', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...registration, websiteTrap: business.websiteTrap, turnstileToken: securityToken }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Registration could not be submitted. Please try again.');
      if (result?.received !== true || !result.registrationId || result.subscriptionCount !== teams.length || result.subscriptionsActive !== false)
        throw new Error('Registration could not be confirmed. Contact 407-610-1998 before trying again.');
      setReceipt(result); setSecurityToken('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit registration. Please try again.');
      setSecurityToken(''); setVerificationVersion(current => current + 1);
    } finally { setBusy(false); }
  }
  function reset() {
    setRequestId(Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join(''));
    setBusiness(emptyBusiness); setTeams([{ id: 1, name: 'Sales 1', email: '', users: 1 }]); nextTeamId.current = 2;
    setConsent(false); setError(''); setReceipt(null); setVerificationVersion(current => current + 1);
  }
  const input = (label: string, name: keyof typeof emptyBusiness, maxLength: number, type = 'text', required = true) =>
    <label key={name} htmlFor={`${formId}-${name}`}>{label}<input id={`${formId}-${name}`} type={type} required={required}
      value={business[name]} maxLength={maxLength} onChange={event => updateBusiness(name, event.target.value)} /></label>;
  const estimatedUsers = teams.reduce((sum, team) => sum + (Number.isFinite(team.users) ? team.users : 0), 0);

  return <section id="salvagepilot-signup" className="sp-registration" aria-labelledby={`${formId}-title`}>
    <div className="sp-registration-heading"><div className="eyebrow dark">BUSINESS + SALES TEAMS</div>
      <h2 id={`${formId}-title`}>Register your business for SalvagePilot</h2>
      <p>One business. A separate subscription for each sales team. Start with {TRIAL_MONTHS} calendar months free after approval, with no card required to apply.</p>
    </div>
    {receipt ? <div className="sp-receipt" role="status" aria-live="polite">
      <h3>Registration recorded for review</h3><p><strong>{business.businessName}</strong> · Reference: <strong>{receipt.registrationId}</strong></p>
      <p>{receipt.subscriptionCount} separate team subscriptions requested. Each team’s activation and billing will be handled separately after verification.</p>
      <ul>{receipt.teams.map((team, index) => <li key={index}><strong>{team.name}</strong> — {team.users} expected active {team.users === 1 ? 'user' : 'users'}, {usd(team.estimatedMonthly)}/month after the trial.</li>)}</ul>
      <p>Our team will contact {business.email} to verify the business and arrange account setup. No subscription is active and no payment has been collected.</p>
      <button type="button" className="cta lead-submit" onClick={reset}>Start another registration</button>
    </div> : <form className="sp-registration-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>1. Business and authorized contact</legend>
        <label className="lead-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={business.websiteTrap} onChange={event => updateBusiness('websiteTrap', event.target.value)} /></label>
        <div className="lead-fields">
          {input('Legal business name', 'businessName', 200)}{input('Business contact name', 'contactName', 200)}
          {input('Business contact email', 'email', 254, 'email')}{input('Business contact phone', 'phone', 50, 'tel')}
          {input('City', 'city', 100)}{input('State / province', 'state', 100)}
          <label>Country<select value={business.country} onChange={event => updateBusiness('country', event.target.value)}><option value="US">United States</option><option value="CA">Canada</option></select></label>
          <label>Relationship to business<select value={business.relationship} onChange={event => updateBusiness('relationship', event.target.value)}><option value="owner">Owner</option><option value="authorized-representative">Authorized representative</option></select></label>
          {input('Business website (optional)', 'businessWebsite', 500, 'url', false)}{input('Yard address (optional)', 'yardAddress', 500, 'text', false)}
        </div>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>2. Sales teams and separate subscriptions</legend>
        <p className="sp-help">Add each team once. Team email is for team communications; leave it blank to use the business contact email. The same owner can request multiple team subscriptions.</p>
        <div className="sp-team-actions"><span>{teams.length} separate {teams.length === 1 ? 'subscription' : 'subscriptions'} requested</span></div>
        <div className="sp-teams">
          {teams.map((team, index) => <div className="sp-team" key={team.id}>
            <div className="sp-team-heading"><h3>Team {index + 1}</h3><button type="button" className="sp-remove" disabled={teams.length === 1} aria-label={`Remove team ${index + 1}`} onClick={() => setTeams(current => current.filter(item => item.id !== team.id))}>Remove</button></div>
            <div className="sp-team-fields">
              <label htmlFor={`${formId}-team-${team.id}-name`}>Sales team name<input id={`${formId}-team-${team.id}-name`} required maxLength={60} value={team.name} onChange={event => updateTeam(team.id, 'name', event.target.value)} /></label>
              <label htmlFor={`${formId}-team-${team.id}-email`}>Team email (optional)<input id={`${formId}-team-${team.id}-email`} type="email" maxLength={254} placeholder={business.email || 'Uses business contact email'} value={team.email} onChange={event => updateTeam(team.id, 'email', event.target.value)} /></label>
              <label htmlFor={`${formId}-team-${team.id}-users`}>Expected active users<input id={`${formId}-team-${team.id}-users`} type="number" min={1} max={500} step={1} required value={team.users || ''} onChange={event => updateTeam(team.id, 'users', Number(event.target.value))} /></label>
            </div>
            <p className="sp-team-estimate">Separate subscription · <strong>{usd(team.users * PRICE_PER_ACTIVE_USER)}/month</strong> estimated after the free trial</p>
          </div>)}
        </div>
        <button className="sp-secondary" type="button" disabled={teams.length >= MAX_SALES_TEAMS} onClick={addTeam}>+ Add sales team</button>
        <small className="sp-help">Your company can have many teams. You can submit up to {MAX_SALES_TEAMS} teams in one request; this is not a company-wide limit.</small>
      </fieldset>
      <div className="sp-billing-summary" aria-live="polite"><div><strong>{teams.length} separate team subscriptions</strong><span>{estimatedUsers} expected active users total</span></div>
        <div><strong>{usd(estimatedUsers * PRICE_PER_ACTIVE_USER)}/month</strong><span>Combined estimate after the free trial</span></div>
      </div>
      <p className="sp-help">{usd(PRICE_PER_ACTIVE_USER)} per active user per month, billed separately for each team. Final billing follows the approved user counts and each team’s trial and renewal dates. Staff will provide Chase payment instructions or Zelle details when payment is due.</p>
      <label className="sp-consent"><input type="checkbox" required checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />I am authorized to register this business and understand that each sales team has a separate subscription and billing after its free trial. I agree to be contacted for verification.</label>
      {turnstileSiteKey && <QuoteTurnstile key={verificationVersion} onToken={setSecurityToken} />}
      <button className="cta lead-submit" type="submit" disabled={busy}>{busy ? 'Submitting registration…' : 'Submit business and teams for review'}</button>
      <p className="sp-help">No payment today. Registration does not activate accounts, charge a card, or publish a directory listing. <a href="/privacy.html">Privacy policy</a></p>
      {error && <p className="sp-error" role="alert">{error}</p>}
    </form>}
  </section>;
}
