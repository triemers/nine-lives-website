// POST /api/merch/orders/:id/capture
// Runs after the buyer approves in PayPal: re-checks stock, takes the
// payment, and counts the sale.
import { findProduct } from '../../../../../src/data/merch.js'
import { json } from '../../../../../server/http.js'
import { isConfigured, paypal, PayPalError } from '../../../../../server/paypal.js'
import { availableFor, isRecorded, recordSale } from '../../../../../server/stock.js'

function parseCustomId(customId = '') {
  const [productId, size, fulfillment] = customId.split('|')
  const product = findProduct(productId)
  if (!product || !product.sizes.includes(size)) return null
  return { product, size, fulfillment }
}

export async function onRequestPost({ params, env }) {
  if (!isConfigured(env)) {
    return json({ error: 'Checkout isn’t set up yet.' }, 503)
  }

  const orderId = String(params.id)
  if (!/^[A-Z0-9]{5,40}$/.test(orderId)) {
    return json({ error: 'Unknown order.' }, 400)
  }

  try {
    const order = await paypal(env, `/v2/checkout/orders/${orderId}`)
    const unit = order.purchase_units?.[0]
    const sale = parseCustomId(unit?.custom_id)
    if (!sale) return json({ error: 'Unknown order.' }, 400)

    const alreadyDone = order.status === 'COMPLETED' || (await isRecorded(env, orderId))

    if (!alreadyDone) {
      if (sale.fulfillment === 'ship' && unit.shipping?.address?.country_code !== 'US') {
        return json({ error: 'Sorry, we can only ship within the US. You haven’t been charged.' }, 422)
      }
      if ((await availableFor(env, sale.product.id, sale.size)) < 1) {
        return json({ error: 'Sorry, that size sold out while you were checking out. You haven’t been charged.', soldOut: true }, 409)
      }
    }

    const captured = order.status === 'COMPLETED'
      ? order
      : await paypal(env, `/v2/checkout/orders/${orderId}/capture`, { method: 'POST', requestId: orderId })

    const capture = captured.purchase_units?.[0]?.payments?.captures?.[0]
    // PENDING means PayPal is holding the money for review; it still counts
    if (!capture || !['COMPLETED', 'PENDING'].includes(capture.status)) {
      return json({ error: 'The payment didn’t go through. You haven’t been charged.' }, 402)
    }

    await recordSale(env, orderId, {
      productId: sale.product.id,
      size: sale.size,
      fulfillment: sale.fulfillment,
      amount: capture.amount?.value,
      captureId: capture.id,
      captureStatus: capture.status,
    })

    return json({
      orderId,
      status: capture.status,
      firstName: captured.payer?.name?.given_name ?? null,
      email: captured.payer?.email_address ?? null,
      fulfillment: sale.fulfillment,
    })
  } catch (error) {
    // Card declined: tell the PayPal buttons to let the buyer pick another way to pay
    if (error instanceof PayPalError && error.issue === 'INSTRUMENT_DECLINED') {
      return json({ retry: true }, 422)
    }
    console.error('PayPal capture failed', orderId, error.status, JSON.stringify(error.details))
    return json({ error: 'Something went wrong finishing your payment. Please check your PayPal account before trying again.' }, 502)
  }
}
