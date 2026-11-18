// POST /api/merch/orders  { productId, size, fulfillment: 'ship' | 'pickup' }
// Creates the PayPal order. Price and shipping come from the catalog here
// on the server, never from the browser.
import { findProduct, optionText, PICKUP_CITY, SHIPPING_CENTS } from '../../../../src/data/merch.js'
import { json } from '../../../../server/http.js'
import { isConfigured, paypal } from '../../../../server/paypal.js'
import { availableFor } from '../../../../server/stock.js'

const FULFILLMENT = ['ship', 'pickup']

function dollars(cents) {
  return (cents / 100).toFixed(2)
}

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) {
    return json({ error: 'Checkout isn’t set up yet.' }, 503)
  }

  const body = await request.json().catch(() => null)
  const product = findProduct(body?.productId)
  const size = body?.size
  const fulfillment = body?.fulfillment

  if (!product || !product.sizes.includes(size) || !FULFILLMENT.includes(fulfillment)) {
    return json({ error: 'Pick a size and shipping or pickup first.' }, 400)
  }

  if ((await availableFor(env, product.id, size)) < 1) {
    return json({ error: 'Sorry, that size just sold out.', soldOut: true }, 409)
  }

  const shippingCents = fulfillment === 'ship' ? SHIPPING_CENTS : 0
  const sizeLabel = optionText(product, size)
  const howLabel = fulfillment === 'ship' ? 'Ship' : `Local pickup (${PICKUP_CITY})`

  try {
    const order = await paypal(env, '/v2/checkout/orders', {
      method: 'POST',
      body: {
        intent: 'CAPTURE',
        purchase_units: [{
          // Read back at capture to know what sold
          custom_id: `${product.id}|${size}|${fulfillment}`,
          description: `${product.name}, ${sizeLabel}, ${howLabel}`,
          amount: {
            currency_code: 'USD',
            value: dollars(product.price + shippingCents),
            breakdown: {
              item_total: { currency_code: 'USD', value: dollars(product.price) },
              shipping: { currency_code: 'USD', value: dollars(shippingCents) },
            },
          },
          items: [{
            name: product.name,
            description: `${sizeLabel} · ${howLabel}`,
            sku: `${product.id}-${size}`.replace(/\s+/g, '-').toLowerCase(),
            quantity: '1',
            category: 'PHYSICAL_GOODS',
            unit_amount: { currency_code: 'USD', value: dollars(product.price) },
          }],
        }],
        application_context: {
          brand_name: 'Nine Lives Cycling Collective',
          // Pickup orders skip the address step entirely
          shipping_preference: fulfillment === 'ship' ? 'GET_FROM_FILE' : 'NO_SHIPPING',
          user_action: 'PAY_NOW',
        },
      },
    })
    return json({ id: order.id })
  } catch (error) {
    console.error('PayPal create order failed', error.status, JSON.stringify(error.details))
    return json({ error: 'Couldn’t start checkout. Please try again.' }, 502)
  }
}
