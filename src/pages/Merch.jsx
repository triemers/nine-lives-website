import { useCallback, useEffect, useState } from 'react'
import MerchCard from '../components/merch/MerchCard'
import { formatPrice, PICKUP_CITY, PRODUCTS, SHIPPING_CENTS } from '../data/merch'
import '../styles/merch.scss'

const ACCENTS = ['lime', 'magenta', 'apricot']
// { clientId, available } from the checkout API, or null if it's unreachable
async function fetchStore() {
  try {
    const response = await fetch('/api/merch', { cache: 'no-store' })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

export default function Merch() {
  // null until /api/merch answers; then { clientId, available }
  const [store, setStore] = useState(null)
  const [unavailable, setUnavailable] = useState(false)

  const applyResult = useCallback(result => {
    if (result) setStore(result)
    setUnavailable(!result)
  }, [])

  const loadStore = useCallback(() => fetchStore().then(applyResult), [applyResult])

  useEffect(() => {
    let active = true
    fetchStore().then(result => {
      if (active) applyResult(result)
    })
    return () => { active = false }
  }, [applyResult])

  return (
    <main className="page">
      <section className="merch section">
        <div className="container">
          <h1 className="merch__title">Merch</h1>
          <div className="page-header__subhead merch__intro">
            <p>Rep the collective. Every purchase helps get our riders to the start line.</p>
            <p>
              Ships anywhere in the US for a flat {formatPrice(SHIPPING_CENTS)}, or pick it up free in {PICKUP_CITY}.
              Pay with PayPal, Venmo or any debit or credit card.
            </p>
          </div>

          {unavailable && (
            <p className="merch__notice" role="status">
              Checkout is having trouble loading right now. Please refresh, or DM us on Instagram @ninelivescycling.
            </p>
          )}

          <div className="merch__grid">
            {PRODUCTS.map((product, index) => (
              <MerchCard
                key={product.id}
                product={product}
                available={store?.available?.[product.id]}
                clientId={store?.clientId}
                loading={!store && !unavailable}
                accent={ACCENTS[index % ACCENTS.length]}
                onStockChange={loadStore}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
