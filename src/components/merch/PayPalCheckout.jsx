import { useEffect, useRef } from 'react'
import { loadPayPal } from './loadPayPal'

const GENERIC_ERROR = 'Something went wrong with checkout. You haven’t been charged. Please try again.'

// PayPal's buttons (PayPal, Venmo, debit/credit card). The buttons render
// once; the current selection and callbacks are read through refs so
// changing size or shipping doesn't re-create the PayPal iframes.
export default function PayPalCheckout({ clientId, selection, onPaid, onFailed }) {
  const containerRef = useRef(null)
  const selectionRef = useRef(selection)
  const onPaidRef = useRef(onPaid)
  const onFailedRef = useRef(onFailed)
  const errorRef = useRef(null)

  useEffect(() => {
    selectionRef.current = selection
    onPaidRef.current = onPaid
    onFailedRef.current = onFailed
  })

  useEffect(() => {
    let buttons = null
    let cancelled = false

    function fail(message, details = {}) {
      errorRef.current = { message, ...details }
      throw new Error(message)
    }

    loadPayPal(clientId)
      .then(paypal => {
        if (cancelled || !containerRef.current) return

        buttons = paypal.Buttons({
          style: { layout: 'vertical', shape: 'rect', height: 44, tagline: false },

          async createOrder() {
            errorRef.current = null
            const response = await fetch('/api/merch/orders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(selectionRef.current),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok || !data.id) fail(data.error ?? GENERIC_ERROR, { soldOut: data.soldOut })
            return data.id
          },

          // Shipping is US only; PayPal shows the buyer a message and lets
          // them pick another address.
          onShippingAddressChange(data, actions) {
            if (data.shippingAddress?.countryCode !== 'US') {
              return actions.reject(data.errors?.COUNTRY_ERROR)
            }
          },

          async onApprove(data, actions) {
            const response = await fetch(`/api/merch/orders/${data.orderID}/capture`, { method: 'POST' })
            const result = await response.json().catch(() => ({}))
            if (result.retry) return actions.restart()
            if (!response.ok) fail(result.error ?? GENERIC_ERROR, { soldOut: result.soldOut })
            onPaidRef.current(result)
          },

          onError() {
            const error = errorRef.current ?? { message: GENERIC_ERROR }
            errorRef.current = null
            onFailedRef.current(error)
          },
        })

        return buttons.render(containerRef.current)
      })
      .catch(error => {
        if (!cancelled) onFailedRef.current({ message: error.message || GENERIC_ERROR })
      })

    return () => {
      cancelled = true
      Promise.resolve(buttons?.close?.()).catch(() => {})
    }
  }, [clientId])

  return <div ref={containerRef} className="merch-card__paypal" />
}
