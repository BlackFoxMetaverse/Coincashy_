"use client";
import Link from 'next/link';
import React, { useState } from 'react';
import { NEWSLETTER_CONSENT_TEXT } from '@/lib/newsletter';

type Status = 'idle' | 'sending' | 'success' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'sending') return;

    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setStatus('error');
      setMessage('Enter a valid email address, like name@example.com.');
      return;
    }
    if (!consent) {
      setStatus('error');
      setMessage('Please tick the box to agree to receive our emails.');
      return;
    }

    setStatus('sending');
    setMessage('');

    let hutk: string | undefined;
    const match = document.cookie.match(/hubspotutk=([^;]+)/);
    if (match) hutk = decodeURIComponent(match[1].trim());

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, consent, website, pageUri: window.location.href, hutk }),
      });
      const json = await res.json().catch(() => null);

      if (res.ok && json?.success) {
        setStatus('success');
        setMessage('Almost done! Check your inbox and click the link to confirm your subscription.');
        setEmail('');
        setConsent(false);
      } else {
        setStatus('error');
        setMessage(json?.message || 'We couldn’t subscribe you right now. Please try again.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Check your connection and try again.');
    }
  };

  return (
    <form className="nl" onSubmit={handleSubmit} noValidate aria-labelledby="nl-title">
      <h4 className="nl-title" id="nl-title">Subscribe to our newsletter</h4>
      <p className="nl-sub">Product launches, market notes and company news. No spam.</p>

      <div className="nl-row">
        <label className="sr-only" htmlFor="nl-email">Email address</label>
        <input
          id="nl-email"
          className="nl-input"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (status === 'error') setStatus('idle'); }}
          aria-invalid={status === 'error' && !EMAIL_RE.test(email.trim()) ? true : undefined}
          aria-describedby="nl-status"
          disabled={status === 'sending'}
          required
        />
        <button className="btn btn-solid btn-sm nl-btn" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? 'Subscribing…' : 'Subscribe'}
        </button>
      </div>

      {/* Honeypot: hidden from people and assistive tech, filled in by bots */}
      <div className="nl-hp" aria-hidden="true">
        <label htmlFor="nl-website">Website</label>
        <input id="nl-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <label className="nl-consent" htmlFor="nl-consent">
        <input
          id="nl-consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => { setConsent(e.target.checked); if (status === 'error') setStatus('idle'); }}
          disabled={status === 'sending'}
        />
        <span>
          {NEWSLETTER_CONSENT_TEXT} See our <Link href="/privacy">Privacy Policy</Link>.
        </span>
      </label>

      <p id="nl-status" className={`nl-status${status === 'success' ? ' is-ok' : status === 'error' ? ' is-bad' : ''}`} role="status" aria-live="polite">
        {status === 'success' || status === 'error' ? message : ''}
      </p>
    </form>
  );
}
