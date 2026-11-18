// GET /api/merch: what the Merch page needs to render checkout.
// The PayPal client ID is public by design (it's in the page's script tag).
import { json } from '../../../server/http.js'
import { isConfigured } from '../../../server/paypal.js'
import { readAvailable } from '../../../server/stock.js'

export async function onRequestGet({ env }) {
  return json({
    clientId: isConfigured(env) ? env.PAYPAL_CLIENT_ID : null,
    available: await readAvailable(env),
  })
}
