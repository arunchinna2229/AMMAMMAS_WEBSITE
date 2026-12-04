import './styles.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { ArrowDown, ArrowRight, Check, ChevronDown, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { addToCart, cartCount, cartSubtotal, readCart, setCartQuantity } from './cart'
import type { Cart } from './cart'
import { publicAsset, responsiveAssetSet } from './assets'
import { formatRupees, ingredients, scenes, sizes } from './data'

const CART_KEY = 'ammammas-demo-cart-v1'

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

function useScrollScenes(onChange: (id: number) => void) {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'))
    if (!targets.length) return
    const ratios = new Map<Element, number>()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => ratios.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0))
      const current = [...ratios.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
      if (current instanceof HTMLElement) onChange(Number(current.dataset.scene))
    }, { threshold: [0.1, 0.25, 0.45, 0.65], rootMargin: '-18% 0px -22% 0px' })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [onChange])
}

function SceneMedia({ image, alt, video, active, width }: { image: string; alt: string; video: string; active: boolean; width: number }) {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const mobile = useMediaQuery('(max-width: 720px)')
  const [ready, setReady] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const shouldPlay = active && !reduceMotion && !mobile

  useEffect(() => {
    setReady(false)
    if (!shouldPlay || !videoRef.current) return
    void videoRef.current.play().catch(() => setReady(false))
    return () => videoRef.current?.pause()
  }, [shouldPlay])

  return (
    <div className="scene-media">
      <img className="scene-still" src={publicAsset(`media/${image}.webp`)} srcSet={responsiveAssetSet(`media/${image}.webp`, width)} sizes="(max-width: 720px) calc(100vw - 44px), (max-width: 1050px) 60vw, 55vw" alt={alt} loading="lazy" decoding="async" />
      {shouldPlay && <video
        ref={videoRef}
        className={`scene-motion${ready ? ' is-ready' : ''}`}
        src={publicAsset(`media/video/${video}.mp4`)}
        poster={publicAsset(`media/${image}.webp`)}
        muted
        playsInline
        loop
        preload="none"
        aria-hidden="true"
        onCanPlay={() => setReady(true)}
      />}
      <span className="media-caption">A taste of Andhra</span>
    </div>
  )
}

function BrandMark({ small = false }: { small?: boolean }) {
  return <img className={small ? 'brand-mark brand-mark-small' : 'brand-mark'} src={publicAsset('media/logo.webp')} srcSet={responsiveAssetSet('media/logo.webp', 2172)} sizes={small ? '128px' : '176px'} alt="AMMAMMA'S — Authentic Andhra Pickles" />
}

function App() {
  const [activeScene, setActiveScene] = useState(0)
  const [selectedGrams, setSelectedGrams] = useState(500)
  const [quantity, setQuantity] = useState(1)
  const [cart, setCart] = useState<Cart>(() => readCart(window.localStorage.getItem(CART_KEY)))
  const [cartOpen, setCartOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const cartButtonRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const selectedSize = sizes.find((size) => size.grams === selectedGrams) ?? sizes[1]
  const totalCount = cartCount(cart)
  const subtotal = cartSubtotal(cart)
  const updateActiveScene = useRef((id: number) => setActiveScene(id)).current
  useScrollScenes(updateActiveScene)

  const openCart = () => {
    returnFocusRef.current = document.activeElement as HTMLElement | null
    setCartOpen(true)
    window.setTimeout(() => {
      if (drawerRef.current?.classList.contains('is-open')) {
        drawerRef.current.querySelector<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]')?.focus({ preventScroll: true })
      }
    }, 0)
  }

  const closeCart = () => {
    setCartOpen(false)
    window.setTimeout(() => returnFocusRef.current?.focus({ preventScroll: true }), 0)
  }

  useEffect(() => {
    try { window.localStorage.setItem(CART_KEY, JSON.stringify(cart)) } catch { /* Storage can be disabled. */ }
  }, [cart])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return
    gsap.registerPlugin(ScrollTrigger)
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal').forEach((element) => {
        gsap.fromTo(element, { y: 22, autoAlpha: 0 }, {
          y: 0, autoAlpha: 1, duration: 0.72, ease: 'power2.out',
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
        })
      })
    })
    return () => context.revert()
  }, [])

  useLayoutEffect(() => {
    if (!cartOpen) return
    const focusable = () => drawerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]')
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeCart()
      if (event.key === 'Tab') {
        const elements = focusable()
        if (!elements?.length) return
        const first = elements[0]
        const last = elements[elements.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.classList.add('drawer-open')
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.classList.remove('drawer-open')
    }
  }, [cartOpen])

  const addProduct = (open = false) => {
    setCart((items) => addToCart(items, { grams: selectedSize.grams, price: selectedSize.price }, quantity))
    setCheckoutMessage('')
    if (open) openCart()
  }

  const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
    setMenuOpen(false)
    const target = event.currentTarget.getAttribute('href')
    if (target?.startsWith('#')) document.querySelector(target)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') setMenuOpen(false)
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <a href="#home" className="header-logo" aria-label="AMMAMMA'S home" onClick={navigate}><BrandMark /></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#home" onClick={navigate}>Home</a><a href="#story" onClick={navigate}>Our Story</a><a href="#making" onClick={navigate}>The Making</a><a href="#shop" onClick={navigate}>Shop</a>
          {import.meta.env.DEV && <a className="v1-prototype-link" href={publicAsset('v2/prototype')}>V2 prototype</a>}
        </nav>
        <div className="header-actions">
          <button className="cart-trigger" type="button" onClick={openCart} aria-label={`Open shopping bag, ${totalCount} items`} ref={cartButtonRef}>
            <ShoppingBag size={19} strokeWidth={1.6} /><span className="cart-trigger-label">Bag</span><span className="cart-count">{totalCount}</span>
          </button>
          <button className="mobile-menu-trigger" type="button" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(!menuOpen)} onKeyDown={onMenuKeyDown}>
            <span>{menuOpen ? 'Close' : 'Menu'}</span>{menuOpen ? <X size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
        {menuOpen && <nav className="mobile-menu" id="mobile-navigation" aria-label="Mobile navigation" onKeyDown={onMenuKeyDown}>
          <a href="#home" onClick={navigate}>Home</a><a href="#story" onClick={navigate}>Our Story</a><a href="#making" onClick={navigate}>The Making</a><a href="#shop" onClick={navigate}>Shop</a>
          {import.meta.env.DEV && <a href={publicAsset('v2/prototype')} onClick={navigate}>V2 prototype</a>}
        </nav>}
      </header>

      <main id="main-content">
        <section className="hero" id="home" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-rule" />A summer, remembered</p>
            <h1 id="hero-title">A Jar Full<br />of <em>Memories.</em></h1>
            <p className="hero-deck">The timeless taste of Andhra Avakaya.</p>
            <p className="telugu-line" lang="te">అమ్మమ్మ చేతి రుచి</p>
            <div className="hero-actions">
              <a className="button button-dark" href="#shop" onClick={navigate}>Explore our Avakaya <ArrowRight size={16} /></a>
              <a className="text-link" href="#story" onClick={navigate}>Discover our story</a>
            </div>
            <p className="hero-note">A little tradition, served by the spoonful.</p>
          </div>
          <figure className="hero-art">
            <div className="hero-art-frame"><img src={publicAsset('media/06-product-reveal.webp')} srcSet={responsiveAssetSet('media/06-product-reveal.webp', 1670)} sizes="(max-width: 760px) calc(100vw - 44px), 55vw" alt="AMMAMMA'S Classic Andhra Avakaya pickle jar, framed by mangoes and spices" fetchPriority="high" decoding="async" /></div>
            <figcaption><span>Classic Andhra Avakaya</span><span>Made for the table</span></figcaption>
            <span className="hero-index" aria-hidden="true">01 <i /> 06</span>
          </figure>
          <a className="scroll-cue" href="#journey" onClick={navigate} aria-label="Scroll to the story"><span>Scroll to savour</span><ArrowDown size={14} /></a>
        </section>

        <section className="journey-intro section-shell" id="journey" aria-labelledby="journey-title">
          <div className="journey-overline"><span>01 — 06</span><span>The making of a memory</span></div>
          <div className="journey-heading reveal"><p className="eyebrow">Rooted in Andhra</p><h2 id="journey-title">From orchard<br />to <em>jar.</em></h2></div>
          <p className="journey-copy reveal">Every spoonful begins with a story. Follow the colours, care and kitchen rituals that make Avakaya feel like home.</p>
          <a className="circle-link reveal" href="#scene-1" onClick={navigate} aria-label="Begin the six-scene story"><ArrowDown size={19} /></a>
        </section>

        <section className="scenes" id="making" aria-label="The six scenes of Avakaya" data-story>
          <div className="scene-meter" aria-live="polite" aria-atomic="true"><span>THE MAKING</span><strong>{String(Math.max(1, activeScene)).padStart(2, '0')} <i>/</i> 06</strong><span className="meter-track"><i style={{ transform: `scaleX(${Math.max(1, activeScene) / 6})` }} /></span><a href="#shop" onClick={navigate}>Skip to shop <ArrowRight size={13} /></a></div>
          {scenes.map((scene, index) => <article className={`scene scene-${scene.tone}${index % 2 ? ' scene-reverse' : ''}`} id={`scene-${scene.id}`} data-scene={scene.id} key={scene.id} aria-labelledby={`scene-title-${scene.id}`}>
            <div className="scene-inner">
              <SceneMedia image={scene.image} alt={scene.alt} video={scene.video} active={activeScene === scene.id} width={scene.width} />
              <div className="scene-copy reveal"><p className="scene-number">SCENE {String(scene.id).padStart(2, '0')} <span>—</span> A SUMMER, REMEMBERED</p><h3 id={`scene-title-${scene.id}`}>{scene.title}</h3><p>{scene.copy}</p>{scene.id === 6 && <a className="button button-light" href="#shop" onClick={navigate}>Shop Avakaya <ArrowRight size={16} /></a>}</div>
            </div>
          </article>)}
        </section>

        <section className="story-section section-shell" id="story" aria-labelledby="story-title">
          <div className="story-photo reveal"><img src={publicAsset('media/02-mango-preparation.webp')} srcSet={responsiveAssetSet('media/02-mango-preparation.webp', 1672)} sizes="(max-width: 760px) 100vw, 50vw" alt="A grandmother preparing mangoes in the warm light of her kitchen" loading="lazy" decoding="async" /><span className="photo-note">A kitchen full of warmth</span></div>
          <div className="story-copy reveal"><p className="eyebrow">A taste of home</p><h2 id="story-title">Some flavours<br />never <em>grow old.</em></h2><p>Some memories stay with us forever. Summer afternoons, freshly cut mangoes, the aroma of traditional spices and the warmth of Ammamma's kitchen.</p><p>AMMAMMA'S is inspired by those unforgettable moments and the timeless flavours of Andhra Avakaya.</p><span className="story-signoff">Made for the memories we share.</span></div>
          <span className="story-aside" aria-hidden="true">A family table, always set</span>
        </section>

        <section className="ingredients-section" id="ingredients" aria-labelledby="ingredients-title">
          <div className="ingredient-photo"><img src={publicAsset('media/03-secret-spices.webp')} srcSet={responsiveAssetSet('media/03-secret-spices.webp', 1672)} sizes="(max-width: 760px) 100vw, 55vw" alt="Traditional spices arranged for Andhra Avakaya" loading="lazy" decoding="async" /></div>
          <div className="ingredient-copy section-shell"><div className="ingredient-heading reveal"><p className="eyebrow">Simple, familiar things</p><h2 id="ingredients-title">A little of<br />what makes it <em>Avakaya.</em></h2><p>Each ingredient brings its own colour, warmth and character to the jar.</p></div><ul className="ingredient-list reveal">{ingredients.map((ingredient, index) => <li key={ingredient}><span>0{index + 1}</span>{ingredient}<ArrowRight size={14} /></li>)}</ul><p className="ingredient-footnote">Ingredients shown for this fictional demonstration brand.</p></div>
          <span className="ingredient-stamp" aria-hidden="true">SIX SIMPLE<br />INGREDIENTS</span>
        </section>

        <section className="shop-section section-shell" id="shop" aria-labelledby="shop-title">
          <div className="shop-intro reveal"><p className="eyebrow">The one we remember</p><h2 id="shop-title">Bring a little<br />home.</h2><p>Classic Andhra Avakaya Mango Pickle</p><a className="text-link" href="#ingredients" onClick={navigate}>Meet the ingredients <ArrowRight size={14} /></a></div>
          <div className="product-image reveal"><img src={publicAsset('media/06-product-reveal.webp')} srcSet={responsiveAssetSet('media/06-product-reveal.webp', 1670)} sizes="(max-width: 600px) calc(100vw - 44px), 38vw" alt="AMMAMMA'S Classic Andhra Avakaya jar" loading="lazy" decoding="async" /><span className="product-image-note">A jar full of memories</span></div>
          <div className="product-details reveal">
            <div className="product-meta"><span>AMMAMMA'S PANTRY</span><span>DEMO PRODUCT</span></div>
            <h3>Classic Andhra<br />Avakaya Mango Pickle</h3>
            <p className="product-description">A bold, nostalgic pickle inspired by fresh summer mangoes and traditional Andhra spices. Made for rice, curd and every meal in between.</p>
            <fieldset className="size-picker"><legend>Choose a jar</legend><div>{sizes.map((size) => <button type="button" key={size.grams} className={selectedGrams === size.grams ? 'size-option is-selected' : 'size-option'} aria-pressed={selectedGrams === size.grams} onClick={() => setSelectedGrams(size.grams)}><span>{size.label}</span><span>{formatRupees(size.price)}</span></button>)}</div></fieldset>
            <div className="buy-row"><div className="quantity-control" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={15} /></button><span aria-live="polite">{quantity}</span><button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(20, value + 1))}><Plus size={15} /></button></div><button className="button button-dark add-button" type="button" onClick={() => addProduct()}>Add to bag <ArrowRight size={16} /></button></div>
            <button className="buy-now" type="button" onClick={() => addProduct(true)}>Buy now — {formatRupees(selectedSize.price * quantity)}</button>
            <p className="demo-note"><Check size={14} /> Demonstration only. No orders or payments are processed.</p>
            <details className="ingredients-details"><summary>Ingredients & details <ChevronDown size={15} /></summary><p>Green mango, red chilli, mustard, fenugreek, sesame oil and salt. Demonstration product details only.</p></details>
          </div>
        </section>

        <section className="closing-cta" aria-labelledby="closing-title"><div className="closing-logo"><BrandMark small /></div><p className="eyebrow">For the next generation</p><h2 id="closing-title">Bring home the<br />taste of <em>memories.</em></h2><p>Inspired by tradition. Made for every generation.</p><a className="button button-light" href="#shop" onClick={navigate}>Explore our Avakaya <ArrowRight size={16} /></a><span className="closing-flourish" aria-hidden="true">అమ్మమ్మ చేతి రుచి</span></section>
      </main>

      <footer className="site-footer"><div className="footer-brand"><BrandMark small /><p>A Jar Full of Memories.</p><span lang="te">అమ్మమ్మ చేతి రుచి</span></div><div className="footer-links"><p>Find your way</p><a href="#story" onClick={navigate}>Our Story</a><a href="#making" onClick={navigate}>The Making</a><a href="#shop" onClick={navigate}>Shop</a></div><div className="footer-note"><p>Some flavours never grow old.</p><span>AMMAMMA'S is a fictional demonstration brand. Product, prices and checkout shown for demonstration only.</span></div><div className="footer-bottom"><span>© {new Date().getFullYear()} AMMAMMA'S</span><a href="#home" onClick={navigate}>Back to the top ↑</a></div></footer>

      <div className={`drawer-backdrop${cartOpen ? ' is-open' : ''}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeCart() }} aria-hidden="true" />
      <aside className={`cart-drawer${cartOpen ? ' is-open' : ''}`} role="dialog" aria-modal={cartOpen ? 'true' : undefined} aria-labelledby="cart-heading" aria-hidden={!cartOpen} ref={drawerRef}>
        <div className="drawer-head"><div><p className="eyebrow">AMMAMMA'S PANTRY</p><h2 id="cart-heading">Your bag <span>({totalCount})</span></h2></div><button type="button" className="icon-button" aria-label="Close shopping bag" onClick={closeCart}><X size={20} /></button></div>
        <div className="drawer-content">
          {cart.length === 0 ? <div className="empty-cart"><span className="empty-bag"><ShoppingBag size={23} /></span><h3>Your bag is waiting.</h3><p>Bring a little tradition to the table.</p><button type="button" className="button button-dark" onClick={closeCart}>Explore Avakaya <ArrowRight size={16} /></button></div> : <>
            <ul className="cart-items">{cart.map((item) => { const size = sizes.find((value) => value.grams === item.grams); return <li className="cart-item" key={item.grams}><img src={publicAsset('media/06-product-reveal.webp')} srcSet={responsiveAssetSet('media/06-product-reveal.webp', 1670)} sizes="90px" alt="" /><div className="cart-item-info"><strong>Classic Andhra Avakaya</strong><span>{size?.label ?? `${item.grams} g`} · {formatRupees(item.price)}</span><div className="cart-line-controls"><button type="button" aria-label={`Remove one ${size?.label ?? item.grams + ' gram'} jar`} onClick={() => setCart((current) => setCartQuantity(current, item.grams, item.quantity - 1))}><Minus size={13} /></button><span>{item.quantity}</span><button type="button" aria-label={`Add one ${size?.label ?? item.grams + ' gram'} jar`} onClick={() => setCart((current) => setCartQuantity(current, item.grams, item.quantity + 1))}><Plus size={13} /></button><button className="remove-item" type="button" onClick={() => setCart((current) => setCartQuantity(current, item.grams, 0))}>Remove</button></div></div><strong className="line-total">{formatRupees(item.price * item.quantity)}</strong></li> })}</ul>
            <div className="cart-summary"><div><span>Subtotal</span><strong>{formatRupees(subtotal)}</strong></div><p>Shipping and taxes are not calculated in this demonstration.</p><button type="button" className="button button-dark checkout-button" onClick={() => setCheckoutMessage('This is a demonstration checkout. No order or payment was created.')}>Continue to demo checkout <ArrowRight size={16} /></button>{checkoutMessage && <p className="checkout-message" role="status">{checkoutMessage}</p>}</div>
          </>}
        </div>
        <p className="drawer-disclaimer">Demonstration only · No real orders or payments</p>
      </aside>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{checkoutMessage}</div>
    </>
  )
}

export default App
