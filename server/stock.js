// Stock tracking for the merch store, kept in Cloudflare Workers KV
// (binding name: MERCH).
//
// KV only stores how many of each size have SOLD through the site.
// Available = inventory in src/data/merch.js minus sold, so restocking is
// just raising the inventory numbers there.
//
// Keys:
//   sold          {"team-tee": {"M": 2}, ...}
//   order:<id>    one record per completed PayPal order; also stops a
//                 retried capture from counting the same sale twice

import { PRODUCTS } from '../src/data/merch.js'

const SOLD_KEY = 'sold'

export function hasStore(env) {
  return Boolean(env.MERCH)
}

async function readSold(env) {
  if (!hasStore(env)) return {}
  return (await env.MERCH.get(SOLD_KEY, 'json')) ?? {}
}

// { productId: { size: available } } for every product and size
export async function readAvailable(env) {
  const sold = await readSold(env)
  const available = {}
  for (const product of PRODUCTS) {
    available[product.id] = {}
    for (const size of product.sizes) {
      const total = product.inventory?.[size] ?? 0
      const gone = sold[product.id]?.[size] ?? 0
      available[product.id][size] = Math.max(0, total - gone)
    }
  }
  return available
}

export async function availableFor(env, productId, size) {
  const available = await readAvailable(env)
  return available[productId]?.[size] ?? 0
}

export async function isRecorded(env, orderId) {
  if (!hasStore(env)) return false
  return (await env.MERCH.get(`order:${orderId}`)) !== null
}

// Counts one sale. KV has no transactions, so two sales of the same item
// in the same instant could both read the old count. At this store's
// volume that's very unlikely; the capture step re-checks stock first to
// keep the window small.
export async function recordSale(env, orderId, sale) {
  if (!hasStore(env)) {
    console.warn('MERCH KV binding missing: sale not counted against stock', orderId)
    return
  }
  if (await isRecorded(env, orderId)) return

  await env.MERCH.put(`order:${orderId}`, JSON.stringify({ ...sale, at: new Date().toISOString() }))

  const sold = await readSold(env)
  sold[sale.productId] ??= {}
  sold[sale.productId][sale.size] = (sold[sale.productId][sale.size] ?? 0) + 1
  await env.MERCH.put(SOLD_KEY, JSON.stringify(sold))
}
