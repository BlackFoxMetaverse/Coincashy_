import { NextResponse } from 'next/server';
import { buildHubSpotContext, getHubSpotSubmitEndpoint, isValidEmail } from '@/lib/hubspot';
import { NEWSLETTER_CONSENT_TEXT, NEWSLETTER_PROCESSING_TEXT } from '@/lib/newsletter';

const NEWSLETTER_FORM_ID =
  process.env.HUBSPOT_NEWSLETTER_FORM_ID || 'beaa7194-0e34-4964-9213-ad67ecd8c928';

// Optional: numeric ID of the HubSpot subscription type (e.g. "Newsletter").
// When set, the contact is opted in to that subscription type in HubSpot.
const SUBSCRIPTION_TYPE_ID = process.env.HUBSPOT_NEWSLETTER_SUBSCRIPTION_TYPE_ID;

type HubSpotError = { message?: string; errorType?: string };

export async function POST(request: Request) {
  try {
    const data = await request.json().catch(() => null);

    if (!data || typeof data !== 'object') {
      return NextResponse.json({ success: false, message: 'Request body is required.' }, { status: 400 });
    }

    // Honeypot: real visitors never see or fill this field. Pretend success so bots learn nothing.
    if (typeof data.website === 'string' && data.website.trim() !== '') {
      return NextResponse.json({ success: true });
    }

    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';

    if (!email || !isValidEmail(email)) {
      return NextResponse.json(
        { success: false, message: 'Enter a valid email address, like name@example.com.' },
        { status: 400 }
      );
    }

    if (data.consent !== true) {
      return NextResponse.json(
        { success: false, message: 'Please tick the box to agree to receive our emails.' },
        { status: 400 }
      );
    }

    const subscriptionTypeId = SUBSCRIPTION_TYPE_ID ? Number(SUBSCRIPTION_TYPE_ID) : NaN;

    const payload = {
      submittedAt: Date.now(),
      fields: [{ objectTypeId: '0-1', name: 'email', value: email }],
      context: buildHubSpotContext(request, {
        pageUri: data.pageUri,
        hutk: data.hutk,
        defaultPageUri: 'https://coincashy.io/',
        pageName: 'Coincashy - Newsletter signup (footer)',
      }),
      legalConsentOptions: {
        consent: {
          consentToProcess: true,
          text: NEWSLETTER_PROCESSING_TEXT,
          communications: Number.isFinite(subscriptionTypeId)
            ? [{ value: true, subscriptionTypeId, text: NEWSLETTER_CONSENT_TEXT }]
            : [],
        },
      },
    };

    const res = await fetch(getHubSpotSubmitEndpoint(NEWSLETTER_FORM_ID), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const responseText = await res.text();
      console.error('HubSpot newsletter submission error:', res.status, responseText);

      let errors: HubSpotError[] = [];
      try {
        errors = JSON.parse(responseText)?.errors ?? [];
      } catch {
        /* non-JSON error body */
      }

      if (errors.some((e) => e.errorType === 'INVALID_EMAIL' || e.errorType === 'BLOCKED_EMAIL')) {
        return NextResponse.json(
          { success: false, message: 'This email address can’t be used. Please try another one.' },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { success: false, message: 'We couldn’t subscribe you right now. Please try again in a moment.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error processing newsletter signup:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
