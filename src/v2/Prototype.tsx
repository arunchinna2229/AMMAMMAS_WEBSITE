import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { publicAsset, responsiveAssetSet } from '../assets'
import rawManifest from './manifest.json'
import {
  FrameSequenceEngine,
  imagePathForFrame,
  progressToFrame,
  validateManifest,
} from './frame-sequence'
import type {
  FrameCacheSnapshot,
  ImageVariant,
  MangoSequenceManifest,
  ScrollDirection,
  V2MangoDebugSnapshot,
} from './frame-sequence'
import './prototype.css'

const manifest = rawManifest as MangoSequenceManifest
validateManifest(manifest)
const frameCount = manifest.source.frameCount
const finalIndex = frameCount - 1
const TERRACOTTA_FRAME = '#7b1f0e'

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

function labelForProgress(progress: number) {
  if (progress < 0.2) return 'THE PERFECT MANGO'
  if (progress < 0.5) return 'PRECISION IN EVERY CUT'
  if (progress < 0.85) return 'FRESHNESS IN EVERY PIECE'
  return 'READY FOR THE MAGIC'
}

function makeDebugSnapshot(input: {
  progress: number
  sequence: FrameCacheSnapshot | null
  variant: ImageVariant
  canvas: HTMLCanvasElement | null
  loadingState: string
}): V2MangoDebugSnapshot {
  return {
    progress: input.progress,
    requestedFrameIndex: input.sequence?.requestedIndex ?? 0,
    renderedFrameIndex: input.sequence?.renderedIndex ?? null,
    frameCount: input.sequence?.frameCount ?? frameCount,
    loadedFrameCount: input.sequence?.loadedFrameCount ?? 0,
    loadingFrameCount: input.sequence?.loadingFrameCount ?? 0,
    failedFrameCount: input.sequence?.failedFrameCount ?? 0,
    variant: input.variant,
    canvas: { width: input.canvas?.width ?? 0, height: input.canvas?.height ?? 0 },
    loadingState: input.loadingState,
    scrollDirection: input.sequence?.direction ?? 'stationary',
    cacheLimit: input.sequence?.cacheLimit ?? 18,
  }
}

function PictureForFrame({ index, className, alt, loading }: { index: number; className?: string; alt: string; loading?: 'eager' | 'lazy' }) {
  const desktop = manifest.sequence.variants.desktop
  const mobile = manifest.sequence.variants.mobile
  const desktopSrc = publicAsset(imagePathForFrame(desktop, index))
  const mobileSrc = publicAsset(imagePathForFrame(mobile, index))
  return (
    <picture>
      <source media="(max-width: 700px)" srcSet={mobileSrc} />
      <img className={className} src={desktopSrc} alt={alt} loading={loading} decoding="async" />
    </picture>
  )
}

export default function V2Prototype() {
  const isMobile = useMediaQuery('(max-width: 700px)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1'
  const stageRef = useRef<HTMLDivElement>(null)
  const regionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progressLabelRef = useRef<HTMLSpanElement>(null)
  const progressValueRef = useRef<HTMLSpanElement>(null)
  const engineRef = useRef<FrameSequenceEngine | null>(null)
  const progressRef = useRef(0)
  const [canvasReady, setCanvasReady] = useState(false)
  const [debugSnapshot, setDebugSnapshot] = useState<V2MangoDebugSnapshot>(() => makeDebugSnapshot({
    progress: 0, sequence: null, variant: isMobile ? 'mobile' : 'desktop', canvas: null, loadingState: 'loading',
  }))
  const variant: ImageVariant = isMobile ? 'mobile' : 'desktop'
  const variantManifest = manifest.sequence.variants[variant]

  useEffect(() => {
    const previousTitle = document.title
    document.title = "AMMAMMA'S — Freshness, Unfolded"
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const region = regionRef.current
    const stage = stageRef.current
    if (!canvas || !region || !stage || reducedMotion) {
      const snapshot = makeDebugSnapshot({ progress: 0, sequence: null, variant, canvas, loadingState: reducedMotion ? 'reduced motion' : 'loading' })
      setDebugSnapshot(snapshot)
      if (debugEnabled) window.__V2_MANGO_DEBUG__ = snapshot
      return
    }

    const context = canvas.getContext('2d', { alpha: false })
    if (!context) {
      setDebugSnapshot(makeDebugSnapshot({ progress: 0, sequence: null, variant, canvas, loadingState: 'canvas unavailable' }))
      return
    }
    let lastDirection: ScrollDirection = 'stationary'
    let currentSequence: FrameCacheSnapshot | null = null
    let disposed = false

    const publish = (loadingState?: string) => {
      const sequence = engineRef.current?.getSnapshot() ?? currentSequence
      currentSequence = sequence
      const state = makeDebugSnapshot({
        progress: progressRef.current,
        sequence,
        variant,
        canvas,
        loadingState: loadingState ?? (sequence && sequence.renderedIndex === sequence.requestedIndex ? 'ready' : 'loading'),
      })
      if (debugEnabled) {
        setDebugSnapshot(state)
        window.__V2_MANGO_DEBUG__ = state
      }
    }

    const drawFrame = (image: { naturalWidth: number; naturalHeight: number }, index: number) => {
      if (disposed) return
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const pixelWidth = Math.max(1, Math.round(rect.width * dpr))
      const pixelHeight = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      context.fillStyle = TERRACOTTA_FRAME
      context.fillRect(0, 0, pixelWidth, pixelHeight)
      const scale = Math.min(pixelWidth / image.naturalWidth, pixelHeight / image.naturalHeight)
      const width = image.naturalWidth * scale
      const height = image.naturalHeight * scale
      context.drawImage(image as CanvasImageSource, (pixelWidth - width) / 2, (pixelHeight - height) / 2, width, height)
      canvas.dataset.renderedFrame = String(index)
      setCanvasReady(true)
      publish()
    }

    const engine = new FrameSequenceEngine({
      frameCount,
      sourceForIndex: (index) => publicAsset(imagePathForFrame(variantManifest, index)),
      onFrame: drawFrame,
      onState: () => publish(),
      concurrency: 4,
      cacheLimit: 18,
      preloadRadius: 10,
    })
    engineRef.current = engine
    engine.request(0, 'stationary')

    const renderProgress = (progress: number, direction: ScrollDirection) => {
      progressRef.current = Math.min(1, Math.max(0, progress))
      lastDirection = direction
      stage.style.setProperty('--scroll-progress', String(progressRef.current))
      const requested = progressToFrame(progressRef.current, frameCount)
      const label = labelForProgress(progressRef.current)
      if (progressLabelRef.current && progressLabelRef.current.textContent !== label) progressLabelRef.current.textContent = label
      if (progressValueRef.current) progressValueRef.current.textContent = `${Math.round(progressRef.current * 100)}%`
      engine.request(requested, direction)
      publish()
    }

    gsap.registerPlugin(ScrollTrigger)
    const animationContext = gsap.context(() => {
      const trigger = ScrollTrigger.create({
        trigger: region,
        pin: stage,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * 3)}`,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => renderProgress(self.progress, self.direction > 0 ? 'forward' : self.direction < 0 ? 'reverse' : lastDirection),
        onRefresh: (self) => {
          if (debugEnabled) window.__V2_SCROLL_TRIGGER__ = { start: self.start, end: self.end }
          renderProgress(self.progress, lastDirection)
        },
      })
      if (debugEnabled) window.__V2_SCROLL_TRIGGER__ = { start: trigger.start, end: trigger.end }
    }, region)

    const resizeObserver = new ResizeObserver(() => engine.redraw())
    resizeObserver.observe(stage)
    const onResize = () => ScrollTrigger.refresh()
    window.addEventListener('resize', onResize, { passive: true })
    publish('loading')

    return () => {
      disposed = true
      resizeObserver.disconnect()
      window.removeEventListener('resize', onResize)
      animationContext.revert()
      engine.destroy()
      if (engineRef.current === engine) engineRef.current = null
      if (window.__V2_MANGO_DEBUG__) delete window.__V2_MANGO_DEBUG__
      if (window.__V2_SCROLL_TRIGGER__) delete window.__V2_SCROLL_TRIGGER__
    }
  }, [debugEnabled, isMobile, reducedMotion, variant, variantManifest])

  return (
    <main className="v2-page">
      <section className="v2-opening" id="opening" aria-labelledby="v2-opening-title">
        <PictureForFrame index={0} className="v2-opening-image" alt="A whole green mango suspended against a terracotta background" loading="eager" />
        <header className="v2-header">
          <a className="v2-wordmark" href={publicAsset('')} aria-label="AMMAMMA'S home">
            <img src={publicAsset('media/logo-800.webp')} srcSet={responsiveAssetSet('media/logo.webp', 2172)} sizes="176px" alt="AMMAMMA'S" />
          </a>
          <span className="v2-header-note">A JAR FULL OF MEMORIES</span>
          <a className="v2-header-link" href="#mango-transform">Explore the mango <span aria-hidden="true">↓</span></a>
        </header>
        <div className="v2-opening-copy">
          <p className="v2-eyebrow"><span /> CLASSIC ANDHRA AVAKAYA</p>
          <h1 id="v2-opening-title">FRESHNESS,<br /><em>UNFOLDED.</em></h1>
          <p>Every great pickle begins with a perfect mango.</p>
        </div>
        <a className="v2-scroll-cue" href="#mango-transform"><span className="v2-scroll-line" />SCROLL TO EXPLORE</a>
        <span className="v2-opening-index" aria-hidden="true">01 <i /> 01</span>
      </section>

      <section className="v2-scroll-region" id="mango-transform" ref={regionRef} aria-label="Scroll-controlled mango transformation">
        <div className="v2-cinematic-stage" ref={stageRef}>
          <PictureForFrame index={0} className={`v2-stage-fallback${canvasReady ? ' is-hidden' : ''}`} alt="Whole green mango, the opening frame of the transformation" loading="eager" />
          <canvas
            className={`v2-sequence-canvas${canvasReady ? ' is-ready' : ''}`}
            ref={canvasRef}
            role="img"
            aria-label="A green mango transforms into floating chopped pieces as you scroll"
          />
          <div className="v2-stage-header" aria-hidden="true"><span>AMMAMMA'S</span><span>THE MAKING OF AVAKAYA</span></div>
          <div className="v2-stage-copy">
            <p className="v2-stage-eyebrow">A MOMENT IN THE MAKING</p>
            <p className="v2-transform-label" aria-live="polite"><span ref={progressLabelRef}>THE PERFECT MANGO</span></p>
            <p className="v2-stage-description">The beginning of something delicious.</p>
          </div>
          <div className="v2-stage-progress"><span className="v2-stage-progress-label">SCROLL TO TRANSFORM</span><span className="v2-progress-value" ref={progressValueRef}>0%</span><span className="v2-progress-track"><i /></span></div>
          <span className="v2-stage-watermark-note">SOURCE FOOTAGE · WATERMARK RETAINED</span>
          {debugEnabled && <aside className="v2-debug-overlay" aria-label="Animation diagnostics" data-testid="v2-debug-overlay">
            <strong>V2 SEQUENCE DEBUG</strong>
            <span>Progress <b>{(debugSnapshot.progress * 100).toFixed(1)}%</b></span>
            <span>Requested <b>{debugSnapshot.requestedFrameIndex} / {debugSnapshot.frameCount - 1}</b></span>
            <span>Rendered <b>{debugSnapshot.renderedFrameIndex ?? '—'}</b></span>
            <span>Loaded <b>{debugSnapshot.loadedFrameCount} · {debugSnapshot.loadingFrameCount} loading</b></span>
            <span>Variant <b>{debugSnapshot.variant}</b></span>
            <span>Canvas <b>{debugSnapshot.canvas.width}×{debugSnapshot.canvas.height}</b></span>
            <span>Status <b>{debugSnapshot.loadingState} · {debugSnapshot.scrollDirection}</b></span>
            <span>Cache <b>{debugSnapshot.loadedFrameCount} / {debugSnapshot.cacheLimit}</b></span>
          </aside>}
        </div>
      </section>

      <section className="v2-closing" aria-labelledby="v2-closing-title">
        <p className="v2-eyebrow"><span /> THE FIRST STEP</p>
        <div className="v2-closing-layout">
          <PictureForFrame index={finalIndex} className="v2-closing-image" alt="Mango transformed into separated fresh pieces" loading="lazy" />
          <div className="v2-closing-copy">
            <p className="v2-closing-overline">FRESH MANGO · ANDHRA AVAKAYA</p>
            <h2 id="v2-closing-title">THE BEGINNING<br />OF SOMETHING<br /><em>DELICIOUS.</em></h2>
            <p>One perfect mango. The start of a story that belongs at every table.</p>
            <a className="v2-back-to-top" href="#opening">Return to the beginning <span aria-hidden="true">↑</span></a>
          </div>
        </div>
        <footer className="v2-footer"><a href={publicAsset('')}>AMMAMMA'S</a><span>A JAR FULL OF MEMORIES</span><a href={publicAsset('v2/prototype?debug=1')}>Diagnostics</a></footer>
      </section>

      {reducedMotion && <section className="v2-reduced-presentation" aria-label="Static beginning and ending states">
        <p className="v2-eyebrow"><span /> REDUCED MOTION · STATIC PRESENTATION</p>
        <div className="v2-reduced-pair">
          <figure><PictureForFrame index={0} alt="Beginning: one whole green mango" loading="lazy" /><figcaption>THE PERFECT MANGO</figcaption></figure>
          <figure><PictureForFrame index={finalIndex} alt="Ending: mango pieces separated in the air" loading="lazy" /><figcaption>FRESHNESS IN EVERY PIECE</figcaption></figure>
        </div>
      </section>}
    </main>
  )
}
