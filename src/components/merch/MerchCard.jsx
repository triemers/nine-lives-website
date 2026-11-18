import { useState } from 'react'
import { formatPrice, PICKUP_CITY, SHIPPING_CENTS } from '../../data/merch'
import PayPalCheckout from './PayPalCheckout'

const LOW_STOCK = 2

export default function MerchCard({ product, available, clientId, loading, accent, onStockChange }) {
  const singleSize = product.sizes.length === 1
  const inStock = size => (available?.[size] ?? 0) > 0
  const soldOut = available && !product.sizes.some(inStock)

  const [size, setSize] = useState(singleSize ? product.sizes[0] : null)
  const [fulfillment, setFulfillment] = useState('ship')
  const [receipt, setReceipt] = useState(null)
  const [error, setError] = useState(null)

  const sizeAvailable = size && inStock(size)
  const left = size ? available?.[size] ?? 0 : 0
  const total = product.price + (fulfillment === 'ship' ? SHIPPING_CENTS : 0)

  function handlePaid(result) {
    setError(null)
    setReceipt(result)
    onStockChange()
  }

  function handleFailed({ message, soldOut: sizeSoldOut }) {
    setError(message)
    if (sizeSoldOut) onStockChange()
  }

  function startOver() {
    setReceipt(null)
    setSize(singleSize ? product.sizes[0] : null)
  }

  return (
    <article className={`merch-card${soldOut ? ' merch-card--sold-out' : ''}`}>
      <div className="merch-card__photo-wrap">
        <span className={`merch-card__highlight merch-card__highlight--${accent}`} aria-hidden="true" />
        {product.image ? (
          <img src={product.image} alt={product.name} className="merch-card__photo" />
        ) : (
          <div className="merch-card__placeholder" aria-hidden="true">
            <span>{product.name}</span>
          </div>
        )}
        {soldOut && <span className="merch-card__badge">Sold out</span>}
      </div>

      <div className="merch-card__body">
        <div className="merch-card__heading">
          <h2 className="merch-card__name">{product.name}</h2>
          <span className="merch-card__price">{formatPrice(product.price)}</span>
        </div>
        <p className="merch-card__description">{product.description}</p>

        {receipt ? (
          <div className="merch-card__receipt" role="status">
            <p className="merch-card__receipt-title">
              Thanks{receipt.firstName ? `, ${receipt.firstName}` : ''}! You’re all set.
            </p>
            <p>
              {receipt.fulfillment === 'pickup'
                ? `We’ll email you${receipt.email ? ` at ${receipt.email}` : ''} to set up pickup in ${PICKUP_CITY}.`
                : 'We’ll ship it to the address on your PayPal order and send tracking when it’s on the way.'}
            </p>
            <p className="merch-card__fine">PayPal is emailing you a receipt. Order {receipt.orderId}</p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={startOver}>
              Buy another
            </button>
          </div>
        ) : soldOut ? null : (
          <>
            {!singleSize && (
              <fieldset className="merch-card__field">
                <legend className="merch-card__label">{product.optionLabel ?? 'Size'}</legend>
                <div className="merch-card__sizes">
                  {product.sizes.map(option => {
                    const out = available && !inStock(option)
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`merch-card__size${size === option ? ' merch-card__size--selected' : ''}`}
                        aria-pressed={size === option}
                        disabled={out}
                        onClick={() => { setSize(option); setError(null) }}
                      >
                        {option}
                        {out && <span className="visually-hidden"> (sold out)</span>}
                      </button>
                    )
                  })}
                </div>
                {sizeAvailable && left <= LOW_STOCK && (
                  <p className="merch-card__low">Only {left} left</p>
                )}
              </fieldset>
            )}

            <fieldset className="merch-card__field">
              <legend className="merch-card__label">Get it</legend>
              <div className="merch-card__options">
                <label className="merch-card__option">
                  <input
                    type="radio"
                    name={`${product.id}-fulfillment`}
                    value="ship"
                    checked={fulfillment === 'ship'}
                    onChange={() => setFulfillment('ship')}
                  />
                  <span>Ship it <em>+{formatPrice(SHIPPING_CENTS)}, US only</em></span>
                </label>
                <label className="merch-card__option">
                  <input
                    type="radio"
                    name={`${product.id}-fulfillment`}
                    value="pickup"
                    checked={fulfillment === 'pickup'}
                    onChange={() => setFulfillment('pickup')}
                  />
                  <span>Pick up in {PICKUP_CITY} <em>free</em></span>
                </label>
              </div>
            </fieldset>

            <p className="merch-card__total">
              Total <strong>{formatPrice(total)}</strong>
            </p>

            {error && <p className="merch-card__error" role="alert">{error}</p>}

            {loading ? (
              <p className="merch-card__hint">Loading checkout…</p>
            ) : !clientId ? (
              <p className="merch-card__hint">Online checkout opens soon.</p>
            ) : sizeAvailable ? (
              <PayPalCheckout
                clientId={clientId}
                selection={{ productId: product.id, size, fulfillment }}
                onPaid={handlePaid}
                onFailed={handleFailed}
              />
            ) : (
              <p className="merch-card__hint">Pick a {(product.optionLabel ?? 'size').toLowerCase()} to check out.</p>
            )}
          </>
        )}
      </div>
    </article>
  )
}
