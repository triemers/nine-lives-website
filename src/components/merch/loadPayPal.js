// Loads PayPal's checkout script once and shares it between product cards.
let sdkPromise = null

export function loadPayPal(clientId) {
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const params = new URLSearchParams({
        'client-id': clientId,
        currency: 'USD',
        intent: 'capture',
        components: 'buttons',
        'enable-funding': 'venmo',
        'disable-funding': 'paylater',
      })
      const script = document.createElement('script')
      script.src = `https://www.paypal.com/sdk/js?${params}`
      script.async = true
      script.onload = () => resolve(window.paypal)
      script.onerror = () => {
        sdkPromise = null
        script.remove()
        reject(new Error('PayPal didn’t load. Check your connection or ad blocker and refresh.'))
      }
      document.head.appendChild(script)
    })
  }
  return sdkPromise
}
