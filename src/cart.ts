export type CartItem = {
  grams: number
  price: number
  quantity: number
}

export type Cart = CartItem[]

export function addToCart(cart: Cart, item: Omit<CartItem, 'quantity'>, quantity = 1): Cart {
  const existing = cart.find((entry) => entry.grams === item.grams)
  if (existing) return cart.map((entry) => entry.grams === item.grams ? { ...entry, quantity: entry.quantity + quantity } : entry)
  return [...cart, { ...item, quantity }]
}

export function setCartQuantity(cart: Cart, grams: number, quantity: number): Cart {
  if (quantity <= 0) return cart.filter((entry) => entry.grams !== grams)
  return cart.map((entry) => entry.grams === grams ? { ...entry, quantity } : entry)
}

export function cartSubtotal(cart: Cart): number {
  return cart.reduce((total, item) => total + item.price * item.quantity, 0)
}

export function cartCount(cart: Cart): number {
  return cart.reduce((total, item) => total + item.quantity, 0)
}

export function readCart(value: string | null): Cart {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is CartItem => Boolean(item)
      && Number.isInteger(item.grams) && item.grams > 0
      && Number.isInteger(item.price) && item.price >= 0
      && Number.isInteger(item.quantity) && item.quantity > 0)
  } catch {
    return []
  }
}
