// Merch catalog. Read by the Merch page AND by the checkout functions in
// functions/api/merch/, so it must stay plain data: no image imports.
// Put product photos in public/merch/ and reference them by path,
// e.g. image: '/merch/team-tee.jpg'.
//
// Prices are in cents (3000 = $30.00) so the math never rounds wrong.
//
// inventory = how many of each size you've had to sell, in total.
// Sales made on the site are subtracted automatically. When more arrive,
// add them to these numbers; if you sell some in person, subtract them.
//
// PLACEHOLDER PRODUCTS: swap in the real ones before going live.

export const SHIPPING_CENTS = 600 // flat rate, US only
export const PICKUP_CITY = 'Portland'

export const PRODUCTS = [
  {
    id: 'team-tee',
    name: 'Team Tee',
    price: 3000,
    description: 'Placeholder. Soft cotton tee with the Nine Lives seal on the chest.',
    image: null,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inventory: { XS: 3, S: 6, M: 8, L: 6, XL: 2 },
  },
  {
    id: 'wordmark-tee',
    name: 'Wordmark Tee',
    price: 3000,
    description: 'Placeholder. Wordmark across the back, small seal on the front.',
    image: null,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    inventory: { XS: 2, S: 4, M: 0, L: 4, XL: 1 },
  },
  {
    id: 'sticker',
    name: 'Sticker',
    price: 500,
    description: 'Placeholder. Weatherproof vinyl sticker for your top tube, bottle or laptop.',
    image: null,
    // optionLabel names the choice when it isn't a size
    optionLabel: 'Shape',
    sizes: ['Circle', 'Rectangle'],
    inventory: { Circle: 25, Rectangle: 25 },
  },
]

// 3000 -> "$30", 2250 -> "$22.50"
export function formatPrice(cents) {
  const dollars = cents / 100
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`
}

// "Size M", "Shape Circle", or just "One size" for single-option products
export function optionText(product, option) {
  if (product.sizes.length === 1) return option
  return `${product.optionLabel ?? 'Size'} ${option}`
}

export function findProduct(id) {
  return PRODUCTS.find(product => product.id === id)
}
