import React, { useId, useState } from 'react';
import { QuoteTurnstile, turnstileSiteKey } from './QuoteLeadForm';

export function SalvagePilotRegistrationForm() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState('');
  const [token, setToken] = useState('');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (turnstileSiteKey && !token) { setError('Complete security verification.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/salvagepilot-registration', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), websiteTrap: trap, turnstileToken: token }) });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.received !== true) throw new Error(result?.error || 'Signup could not be confirmed. Please try again.');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign up. Please try again.');
      setToken(''); setVersion(value => value + 1);
    } finally { setBusy(false); }
  }
  return <section id="salvagepilot-signup" className="sp-registration" aria-labelledby={`${id}-title`}>
    <div className="sp-registration-heading"><div className="eyebrow dark">START WITH YOUR EMAIL</div>
      <h2 id={`${id}-title`}>Sign up for SalvagePilot</h2>
      <p>Verify your email to create your Business Admin Manager account. We’ll send a temporary password so you can sign in, change your password, and set up MFA.</p>
    </div>
    {sent ? <div className="sp-receipt" role="status" aria-live="polite"><h3>Check your email</h3>
      <p>If this email is eligible for a new account, a verification link is on its way. Confirm your email to receive your temporary password. The link and temporary password each expire after 24 hours.</p>
      <p>Already have an account? Use your existing SalvagePilot login. Need help? Call <a href="tel:4076101998">407-610-1998</a>.</p>
    </div> : <form className="sp-registration-form" onSubmit={submit}>
      <fieldset disabled={busy}><legend>Business administrator email</legend>
        <label className="lead-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={event => setTrap(event.target.value)} /></label>
        <label htmlFor={`${id}-email`}>Email address<input id={`${id}-email`} type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
      </fieldset>
      {turnstileSiteKey && <QuoteTurnstile key={version} onToken={setToken} />}
      <button className="cta lead-submit" type="submit" disabled={busy}>{busy ? 'Sending verification…' : 'Sign up — verify my email'}</button>
      {error && <p className="sp-error" role="alert">{error}</p>}
      <p className="sp-help">After secure login, set up your business, work location and operating team. Each team starts with at least five paid workforce licenses for executive roles in sales, support, purchase, accounting or administration. Each workforce license includes one introductory management slot, reserved for managers and owners. Default trials are 60 days for workforce and 90 days for management; Superadmin may adjust your team’s dates. After each trial, assigned licenses cost $30 per month. Your Admin Manager can invite people, assign multiple roles and maintain the organization chart. Vacant positions do not consume licenses.</p>
    </form>}
  </section>;
}
