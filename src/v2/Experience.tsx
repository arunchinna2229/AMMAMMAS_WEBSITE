import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Menu,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react'
import { publicAsset } from '../assets'
import {
  addToCart,
  cartCount,
  cartSubtotal,
  readCart,
  setCartQuantity,
} from '../cart'
import type { Cart } from '../cart'
import { formatRupees, sizes } from '../data'
import CinematicStage from './CinematicStage'
import './experience.css'

const CART_KEY = 'ammammas-demo-cart-v1'

type CinematicScene = {
  number: string
  title: string
  copy: string
  video: string
  poster: string
  posterAlt: string
  nextPoster: string
  tone: string
  id?: string
}

const scenes: CinematicScene[] = [
  {
    number: '01',
    title: 'A SUMMER,\nREMEMBERED.',
    copy: 'Every summer begins with the first harvest.',
    video: '02-crate-filling.mp4',
    poster: '03-crate-start',
    posterAlt: 'An empty wooden crate waiting for fresh green mangoes',
    nextPoster: '05-floating-mangoes-start',
    tone: '#a16f4f',
    id: 'v2-main',
  },
  {
    number: '02',
    title: 'The season rises.',
    copy: 'Fresh mangoes lift into the warmth of the season.',
    video: '03-floating-mangoes.mp4',
    poster: '05-floating-mangoes-start',
    posterAlt: 'A wooden crate filled with green mangoes',
    nextPoster: '01-mango-start',
    tone: '#a85c38',
    id: 'chapter-02',
  },
  {
    number: '03',
    title: 'The first cut.',
    copy: 'Whole mango, cut into the pieces at the heart of Avakaya.',
    video: '01-mango-transformation.mp4',
    poster: '01-mango-start',
    posterAlt: 'One whole green mango against a terracotta background',
    nextPoster: '07-spices-start',
    tone: '#a34331',
    id: 'chapter-03',
  },
  {
    number: '04',
    title: 'The warmth of Avakaya.',
    copy: 'Red chilli, mustard and golden sesame oil.',
    video: '04-secret-ingredients.mp4',
    poster: '07-spices-start',
    posterAlt: 'Fresh mango pieces ready for traditional spices',
    nextPoster: '09-jar-filling-start',
    tone: '#8e382a',
    id: 'ingredients',
  },
  {
    number: '05',
    title: 'A recipe, held close.',
    copy: 'The warmth of spice, the richness of oil, a jar filled with care.',
    video: '05-jar-filling.mp4',
    poster: '09-jar-filling-start',
    posterAlt: 'Spiced mango pieces poised above an open jar',
    nextPoster: '11-product-reveal-start',
    tone: '#873126',
    id: 'chapter-05',
  },
  {
    number: '06',
    title: 'Ready for every table.',
    copy: 'A familiar flavour, made to be shared.',
    video: '06-product-reveal.mp4',
    poster: '11-product-reveal-start',
    posterAlt: 'An AMMAMMA’S Avakaya jar among mango pieces and spice',
    nextPoster: '12-product-reveal-end',
    tone: '#7d2f25',
    id: 'chapter-06',
  },
]

function poster(name: string) {
  return publicAsset('v2/story/posters/' + name + '.webp')
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

function readSavedCart(): Cart {
  try {
    return readCart(window.localStorage.getItem(CART_KEY))
  } catch {
    return []
  }
}

export default function V2Experience() {
  const reducedMotion = useReducedMotion()
  const [selectedGrams, setSelectedGrams] = useState(500)
  const [quantity, setQuantity] = useState(1)
  const [cart, setCart] = useState<Cart>(readSavedCart)
  const [cartOpen, setCartOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [headerSolid, setHeaderSolid] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const drawerRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const selectedSize = sizes.find((size) => size.grams === selectedGrams) ?? sizes[1]
  const itemCount = cartCount(cart)
  const subtotal = cartSubtotal(cart)

  useEffect(() => {
    document.title = 'AMMAMMA’S — A Summer, Remembered'
    document.querySelector('meta[name="description"]')?.setAttribute(
      'content',
      'From a green mango to the jar at the centre of every table. Discover AMMAMMA’S Classic Andhra Avakaya.',
    )
  }, [])

  useEffect(() => {
    const onScroll = () => setHeaderSolid(window.scrollY > 32)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle('is-visible', entry.isIntersecting))
    }, { threshold: 0.14 })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch {
      // The demo remains usable when browser storage is unavailable.
    }
  }, [cart])

  useEffect(() => {
    if (!cartOpen) return
    const previous = returnFocusRef.current
    const focusable = () => drawerRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex="0"]',
    )
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setCartOpen(false)
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items?.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.classList.add('drawer-open')
    window.setTimeout(() => focusable()?.[0]?.focus({ preventScroll: true }), 0)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.classList.remove('drawer-open')
      previous?.focus({ preventScroll: true })
    }
  }, [cartOpen])

  const openCart = () => {
    returnFocusRef.current = document.activeElement as HTMLElement | null
    setMenuOpen(false)
    setCartOpen(true)
  }

  const closeCart = () => setCartOpen(false)

  const addProduct = (openCartAfter = true) => {
    setCart((items) => addToCart(items, { grams: selectedSize.grams, price: selectedSize.price }, quantity))
    setCheckoutMessage('')
    if (openCartAfter) openCart()
  }

  const closeMenu = () => setMenuOpen(false)

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') closeMenu()
  }

  const handleBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) closeCart()
  }

  return (
    <main className="v2-experience">
      <a className="v2-skip-link" href="#v2-main">Skip to the story</a>
      <header className={'v2-nav' + (headerSolid ? ' is-solid' : '')}>
        <a className="v2-nav-brand" href={publicAsset('')} aria-label="AMMAMMA’S home">
          <img
            src={publicAsset('media/logo-400.webp')}
            srcSet={`${publicAsset('media/logo-400.webp')} 400w, ${publicAsset('media/logo-800.webp')} 800w, ${publicAsset('media/logo.webp')} 2172w`}
            sizes="(max-width: 580px) 125px, 171px"
            width="400"
            height="134"
            alt="AMMAMMA’S"
          />
        </a>
        <nav className="v2-desktop-links" aria-label="Main navigation">
          <a href="#journey">The making</a>
          <a href="#ingredients">Ingredients</a>
          <a href="#shop">The jar</a>
        </nav>
        <div className="v2-nav-actions">
          <button
            className="v2-bag-button"
            type="button"
            onClick={openCart}
            aria-label={'Open shopping bag, ' + itemCount + ' items, Bag'}
          >
            <ShoppingBag size={17} strokeWidth={1.6} />
            <span>Bag</span>
            <span className="v2-bag-count">{itemCount}</span>
          </button>
          <button
            className="v2-menu-button"
            type="button"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="v2-mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
            onKeyDown={handleMenuKeyDown}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menuOpen && (
          <nav className="v2-mobile-links" id="v2-mobile-navigation" aria-label="Mobile navigation">
            <a href="#journey" onClick={closeMenu}>The making <ArrowRight size={16} /></a>
            <a href="#ingredients" onClick={closeMenu}>Ingredients <ArrowRight size={16} /></a>
            <a href="#shop" onClick={closeMenu}>The jar <ArrowRight size={16} /></a>
          </nav>
        )}
      </header>

      <div className="v2-cinematic-story" id="journey">
        {scenes.map((scene, index) => (
          <CinematicStage
            key={scene.number}
            number={scene.number}
            title={scene.title}
            copy={scene.copy}
            video={scene.video}
            poster={scene.poster}
            posterAlt={scene.posterAlt}
            nextPoster={scene.nextPoster}
            tone={scene.tone}
            reducedMotion={reducedMotion}
            hero={index === 0}
            id={scene.id}
          />
        ))}
      </div>

      <section className="v2-shop" id="shop" aria-labelledby="v2-shop-title">
        <div className="v2-shop-inner">
        <div className="v2-shop-heading" data-reveal>
          <p className="v2-overline v2-overline-dark"><span /> THE JAR AT THE CENTRE</p>
          <h2 id="v2-shop-title">Bring a little<br /><em>home.</em></h2>
          <p>Classic Andhra Avakaya, for the table and the stories around it.</p>
        </div>
        <figure className="v2-shop-image" data-reveal>
          <img src={poster('12-product-reveal-end')} alt="A finished jar of AMMAMMA’S Classic Andhra Avakaya with mango and spices" loading="lazy" decoding="async" />
          <figcaption>A JAR FULL OF MEMORIES</figcaption>
        </figure>
        <div className="v2-product-card" data-reveal>
          <div className="v2-product-meta"><span>AMMAMMA’S PANTRY</span><span>DEMO PRODUCT</span></div>
          <h3>Classic Andhra Avakaya</h3>
          <p className="v2-product-description">A bold, nostalgic pickle inspired by fresh summer mangoes and the traditional spices of Andhra.</p>
          <fieldset className="v2-size-picker">
            <legend>Choose your jar</legend>
            <div>
              {sizes.map((size) => (
                <button
                  type="button"
                  key={size.grams}
                  className={selectedGrams === size.grams ? 'is-selected' : ''}
                  aria-pressed={selectedGrams === size.grams}
                  onClick={() => setSelectedGrams(size.grams)}
                >
                  <span>{size.label}</span>
                  <span>{formatRupees(size.price)}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="v2-buy-row">
            <div className="v2-quantity" aria-label="Quantity">
              <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(20, value + 1))}><Plus size={14} /></button>
            </div>
            <button className="v2-button v2-button-dark" type="button" onClick={() => addProduct()}>
              Add to bag <ArrowRight size={15} />
            </button>
          </div>
          <button className="v2-buy-now" type="button" onClick={() => addProduct()}>
            Add a {selectedSize.label} jar — {formatRupees(selectedSize.price * quantity)}
          </button>
          <p className="v2-demo-note"><Check size={14} /> Demonstration only. No orders or payments are processed.</p>
          <details className="v2-product-details">
            <summary>Ingredients & details <ChevronDown size={15} /></summary>
            <p>Green mango, red chilli, mustard, fenugreek, sesame oil and salt. Demonstration product details only.</p>
          </details>
        </div>
        </div>
      </section>

      <section className="v2-closing" aria-labelledby="v2-closing-title">
        <p className="v2-overline"><span /> FOR EVERY TABLE, FOR EVERY GENERATION</p>
        <h2 id="v2-closing-title">Some flavours<br />never grow <em>old.</em></h2>
        <p>Inspired by tradition. Made for the memories we share.</p>
        <a className="v2-button v2-button-light" href="#shop">Find your jar <ArrowRight size={15} /></a>
        <span className="v2-closing-flourish" lang="te">అమ్మమ్మ చేతి రుచి</span>
      </section>

      <footer className="v2-footer">
        <div className="v2-footer-brand">
          <a href={publicAsset('')} aria-label="AMMAMMA’S home">AMMAMMA’S</a>
          <p>A jar full of memories.</p>
          <span lang="te">అమ్మమ్మ చేతి రుచి</span>
        </div>
        <nav aria-label="Footer navigation">
          <p>Find your way</p>
          <a href="#journey">Our story</a>
          <a href="#journey">The making</a>
          <a href="#shop">The jar</a>
        </nav>
        <div className="v2-footer-note">
          <p>A summer, remembered.</p>
          <span>AMMAMMA’S is a fictional demonstration brand. Product, prices and checkout shown for demonstration only.</span>
        </div>
        <div className="v2-footer-bottom">
          <span>© {new Date().getFullYear()} AMMAMMA’S</span>
          <a href={publicAsset('v1')}>Visit the original storefront</a>
          <a href={publicAsset('v2/prototype')}>Mango scroll prototype</a>
          <a href="#v2-main">Back to the top ↑</a>
        </div>
        <div className="v2-portfolio-credit" aria-label="DIGITAL ARUN portfolio credit">
          <p className="v2-portfolio-credit-title">Designed &amp; Developed by <strong>DIGITAL ARUN</strong></p>
          <p>A cinematic e-commerce demonstration by Arun Tech Solutions.</p>
          <p>Want a website like this for your business? <a href="https://wa.me/9175696752552">Contact us.</a></p>
          <p>WhatsApp: <a href="https://wa.me/9175696752552">+91 7569672552</a></p>
        </div>
      </footer>

      <div
        className={'v2-cart-backdrop' + (cartOpen ? ' is-open' : '')}
        onMouseDown={handleBackdropMouseDown}
        aria-hidden="true"
      />
      <aside
        className={'v2-cart-drawer' + (cartOpen ? ' is-open' : '')}
        role="dialog"
        aria-modal={cartOpen ? 'true' : undefined}
        aria-labelledby="v2-cart-heading"
        aria-hidden={!cartOpen}
        ref={drawerRef}
      >
        <div className="v2-drawer-head">
          <div>
            <p className="v2-overline v2-overline-dark"><span /> AMMAMMA’S PANTRY</p>
            <h2 id="v2-cart-heading">Your bag <span>({itemCount})</span></h2>
          </div>
          <button className="v2-icon-button" type="button" aria-label="Close shopping bag" onClick={closeCart}><X size={19} /></button>
        </div>
        <div className="v2-drawer-content">
          {cart.length === 0 ? (
            <div className="v2-empty-cart">
              <span><ShoppingBag size={22} /></span>
              <h3>Your bag is waiting.</h3>
              <p>Bring a little tradition to the table.</p>
              <button className="v2-button v2-button-dark" type="button" onClick={closeCart}>Explore the jar <ArrowRight size={15} /></button>
            </div>
          ) : (
            <>
              <ul className="v2-cart-items">
                {cart.map((item) => {
                  const size = sizes.find((value) => value.grams === item.grams)
                  const label = size?.label ?? (item.grams + ' g')
                  return (
                    <li key={item.grams}>
                      <img src={poster('12-product-reveal-end')} alt="" />
                      <div className="v2-cart-line">
                        <strong>Classic Andhra Avakaya</strong>
                        <span>{label} · {formatRupees(item.price)}</span>
                        <div className="v2-cart-quantity">
                          <button type="button" aria-label={'Remove one ' + label + ' jar'} onClick={() => setCart((current) => setCartQuantity(current, item.grams, item.quantity - 1))}><Minus size={12} /></button>
                          <span>{item.quantity}</span>
                          <button type="button" aria-label={'Add one ' + label + ' jar'} onClick={() => setCart((current) => setCartQuantity(current, item.grams, item.quantity + 1))}><Plus size={12} /></button>
                          <button className="v2-remove-item" type="button" onClick={() => setCart((current) => setCartQuantity(current, item.grams, 0))}>Remove</button>
                        </div>
                      </div>
                      <strong className="v2-line-total">{formatRupees(item.price * item.quantity)}</strong>
                    </li>
                  )
                })}
              </ul>
              <div className="v2-cart-summary">
                <div><span>Subtotal</span><strong>{formatRupees(subtotal)}</strong></div>
                <p>Shipping and taxes are not calculated in this demonstration.</p>
                <button className="v2-button v2-button-dark" type="button" onClick={() => setCheckoutMessage('This is a demonstration checkout. No order or payment was created.')}>
                  Continue to demo checkout <ArrowRight size={15} />
                </button>
                {checkoutMessage && <p className="v2-checkout-message" role="status">{checkoutMessage}</p>}
              </div>
            </>
          )}
        </div>
        <p className="v2-drawer-disclaimer">Demonstration only · No real orders or payments</p>
      </aside>
      <div className="v2-sr-only" aria-live="polite" aria-atomic="true">{checkoutMessage}</div>
    </main>
  )
}
