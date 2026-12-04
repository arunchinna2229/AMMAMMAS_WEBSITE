import { describe, expect, it } from 'vitest'
import { addToCart, cartCount, cartSubtotal, readCart, setCartQuantity } from '../src/cart'

describe('demo cart', () => {
  it('combines matching jar sizes and keeps different sizes separate', () => {
    const cart = addToCart(addToCart([], { grams: 500, price: 349 }), { grams: 500, price: 349 }, 2)
    const withSmall = addToCart(cart, { grams: 250, price: 199 })
    expect(withSmall).toEqual([{ grams: 500, price: 349, quantity: 3 }, { grams: 250, price: 199, quantity: 1 }])
  })

  it('calculates subtotal and item count accurately', () => {
    const cart = [{ grams: 500, price: 349, quantity: 2 }, { grams: 1000, price: 599, quantity: 1 }]
    expect(cartSubtotal(cart)).toBe(1297)
    expect(cartCount(cart)).toBe(3)
  })

  it('removes a line when its quantity reaches zero', () => {
    expect(setCartQuantity([{ grams: 250, price: 199, quantity: 1 }], 250, 0)).toEqual([])
  })

  it('handles missing, malformed and partially invalid persisted data', () => {
    expect(readCart(null)).toEqual([])
    expect(readCart('{broken')).toEqual([])
    expect(readCart(JSON.stringify([{ grams: 500, price: 349, quantity: 2 }, { grams: 250, price: -1, quantity: 3 }]))).toEqual([{ grams: 500, price: 349, quantity: 2 }])
  })
})
