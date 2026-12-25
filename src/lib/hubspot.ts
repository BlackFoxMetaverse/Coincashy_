// Shared helpers for submitting to the HubSpot Forms API (v3, unauthenticated submit endpoint).
// Used by /api/contact and /api/newsletter.

export const HUBSPOT_PORTAL_ID = process.env.HUBSPOT_PORTAL_ID || '247718972';
const HUBSPOT_REGION = (process.env.HUBSPOT_REGION || 'na2').toLowerCase();

export function getHubSpotSubmitEndpoint(formId: string): string {
  const baseHost =
    HUBSPOT_REGION === 'na2'
      ? 'https://api-na2.hsforms.com'
      : HUBSPOT_REGION === 'eu1'
      ? 'https://api-eu1.hsforms.com'
      : 'https://api.hsforms.com';

  return `${baseHost}/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${formId}`;
}

/** Client IP from proxy headers, so HubSpot can attribute the submission. */
export function getClientIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  return forwarded ? forwarded.split(',')[0].trim() : realIp || undefined;
}

/**
 * HubSpot tracking cookie (hubspotutk). Prefers the value the browser sent in the body,
 * falls back to the cookie header. Links the submission to the visitor's browsing history.
 */
export function getHubSpotUtk(request: Request, bodyHutk?: unknown): string | undefined {
  if (typeof bodyHutk === 'string' && bodyHutk.trim()) return bodyHutk.trim();
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/hubspotutk=([^;]+)/);
  return match ? decodeURIComponent(match[1].trim()) : undefined;
}

export function buildHubSpotContext(
  request: Request,
  opts: { pageUri?: unknown; hutk?: unknown; defaultPageUri: string; pageName: string }
): Record<string, string> {
  const context: Record<string, string> = {
    pageUri:
      typeof opts.pageUri === 'string' && opts.pageUri.trim() ? opts.pageUri.trim() : opts.defaultPageUri,
    pageName: opts.pageName,
  };

  const ip = getClientIp(request);
  if (ip) context.ipAddress = ip;

  const hutk = getHubSpotUtk(request, opts.hutk);
  if (hutk) context.hutk = hutk;

  return context;
}

export const isValidEmail = (value: string) =>
  value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
