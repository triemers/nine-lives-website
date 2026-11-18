// Small PayPal REST client for the merch checkout functions.
// Needs these environment variables on the Cloudflare project (or in
// .dev.vars locally):
//   PAYPAL_CLIENT_ID      public app ID from developer.paypal.com
//   PAYPAL_CLIENT_SECRET  secret for that app (store it as a Secret)
//   PAYPAL_ENV            'sandbox' for test money, 'live' for real money

const API_BASE = {
  sandbox: 'https://api-m.sandbox.paypal.com',
  live: 'https://api-m.paypal.com',
}

export class PayPalError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details
  }

  // PayPal's machine-readable reason, e.g. 'INSTRUMENT_DECLINED'
  get issue() {
    return this.details?.details?.[0]?.issue
  }
}

export function isConfigured(env) {
  return Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET)
}

function apiBase(env) {
  return env.PAYPAL_ENV === 'live' ? API_BASE.live : API_BASE.sandbox
}

async function accessToken(env) {
  const credentials = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`)
  const response = await fetch(`${apiBase(env)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.access_token) {
    throw new PayPalError('Could not sign in to PayPal', response.status, data)
  }
  return data.access_token
}

// Calls the PayPal API. requestId makes a POST safe to retry: PayPal
// returns the first result instead of doing the work twice.
export async function paypal(env, path, { method = 'GET', body, requestId } = {}) {
  const token = await accessToken(env)
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
  if (requestId) headers['PayPal-Request-Id'] = requestId

  const response = await fetch(`${apiBase(env)}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new PayPalError(data.message || `PayPal request failed (${response.status})`, response.status, data)
  }
  return data
}
