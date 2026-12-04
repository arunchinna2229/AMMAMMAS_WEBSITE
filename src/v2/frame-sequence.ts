export type ScrollDirection = 'forward' | 'reverse' | 'stationary'
export type ImageVariant = 'desktop' | 'mobile'

export interface SequenceVariantManifest {
  directory: string
  width: number
  height: number
  quality: number
  encoder: string
  framePattern: string
  frameCount: number
  totalBytes: number
  averageFrameBytes: number
  largestFrameBytes: number
  firstFramePath: string
  finalFramePath: string
}

export interface MangoSequenceManifest {
  schemaVersion: number
  generatedWith: string
  source: {
    path: string
    sha256: string
    width: number
    height: number
    durationSeconds: number
    frameRate: { numerator: number; denominator: number; value: number }
    frameCount: number
  }
  sequence: {
    framePattern: string
    indexBase: number
    extraction: string
    variants: Record<ImageVariant, SequenceVariantManifest>
  }
}

export interface FrameImage {
  naturalWidth: number
  naturalHeight: number
}

export interface FrameCacheSnapshot {
  requestedIndex: number
  renderedIndex: number | null
  frameCount: number
  loadedFrameCount: number
  loadingFrameCount: number
  failedFrameCount: number
  cacheLimit: number
  direction: ScrollDirection
}

export interface V2MangoDebugSnapshot {
  progress: number
  requestedFrameIndex: number
  renderedFrameIndex: number | null
  frameCount: number
  loadedFrameCount: number
  loadingFrameCount: number
  failedFrameCount: number
  variant: ImageVariant
  canvas: { width: number; height: number }
  loadingState: string
  scrollDirection: ScrollDirection
  cacheLimit: number
}

declare global {
  interface Window {
    __V2_MANGO_DEBUG__?: V2MangoDebugSnapshot
    __V2_SCROLL_TRIGGER__?: { start: number; end: number }
  }
}

export type LoadFrame = (src: string, index: number) => Promise<FrameImage>

interface FrameEntry {
  index: number
  status: 'queued' | 'loading' | 'loaded' | 'failed'
  image?: FrameImage
  touched: number
}

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0
  return Math.min(1, Math.max(0, progress))
}

export function progressToFrame(progress: number, frameCount: number): number {
  if (!Number.isInteger(frameCount) || frameCount < 1) throw new RangeError('frameCount must be a positive integer')
  return Math.round(clampProgress(progress) * (frameCount - 1))
}

export function validateManifest(value: unknown): asserts value is MangoSequenceManifest {
  if (!value || typeof value !== 'object') throw new Error('Manifest must be an object')
  const manifest = value as Partial<MangoSequenceManifest>
  if (manifest.schemaVersion !== 1 || !manifest.source || !manifest.sequence) throw new Error('Unsupported or incomplete sequence manifest')
  if (!Number.isInteger(manifest.source.frameCount) || (manifest.source.frameCount ?? 0) < 1) throw new Error('Manifest source frameCount is invalid')
  if (!manifest.source.sha256 || !Number.isFinite(manifest.source.durationSeconds)) throw new Error('Manifest source metadata is incomplete')
  if (manifest.sequence.indexBase !== 0 || !manifest.sequence.framePattern.includes('%04d')) throw new Error('Manifest must describe a zero-based four-digit frame sequence')
  const variants = manifest.sequence.variants
  if (!variants?.desktop || !variants.mobile) throw new Error('Manifest must contain desktop and mobile variants')
  for (const name of ['desktop', 'mobile'] as const) {
    const variant = variants[name]
    if (!Number.isInteger(variant.width) || variant.width < 1 || !Number.isInteger(variant.height) || variant.height < 1) throw new Error(`Manifest ${name} dimensions are invalid`)
    if (variant.frameCount !== manifest.source.frameCount || variant.framePattern !== manifest.sequence.framePattern) throw new Error(`Manifest ${name} frame metadata does not match the source`)
    if (!variant.firstFramePath || !variant.finalFramePath || !Number.isInteger(variant.totalBytes) || variant.totalBytes < 1) throw new Error(`Manifest ${name} paths or size are invalid`)
  }
}

export function imagePathForFrame(variant: SequenceVariantManifest, index: number): string {
  const safeIndex = Math.min(variant.frameCount - 1, Math.max(0, Math.trunc(index)))
  const filename = variant.framePattern.replace('%04d', String(safeIndex).padStart(4, '0'))
  return `${variant.directory}/${filename}`
}

export interface FrameSequenceEngineOptions {
  frameCount: number
  sourceForIndex: (index: number) => string
  onFrame: (image: FrameImage, index: number) => void
  onState?: (snapshot: FrameCacheSnapshot) => void
  loadImage?: LoadFrame
  concurrency?: number
  cacheLimit?: number
  preloadRadius?: number
}

export class FrameSequenceEngine {
  readonly frameCount: number
  readonly cacheLimit: number
  private readonly sourceForIndex: (index: number) => string
  private readonly onFrame: (image: FrameImage, index: number) => void
  private readonly onState?: (snapshot: FrameCacheSnapshot) => void
  private readonly loadImage: LoadFrame
  private readonly concurrency: number
  private readonly preloadRadius: number
  private entries = new Map<number, FrameEntry>()
  private queue: number[] = []
  private activeCount = 0
  private tick = 0
  private requestedIndex = 0
  private renderedIndex: number | null = null
  private direction: ScrollDirection = 'stationary'
  private destroyed = false

  constructor(options: FrameSequenceEngineOptions) {
    if (!Number.isInteger(options.frameCount) || options.frameCount < 1) throw new RangeError('frameCount must be a positive integer')
    this.frameCount = options.frameCount
    this.sourceForIndex = options.sourceForIndex
    this.onFrame = options.onFrame
    this.onState = options.onState
    this.loadImage = options.loadImage ?? loadBrowserImage
    this.concurrency = Math.max(1, options.concurrency ?? 4)
    this.cacheLimit = Math.max(1, options.cacheLimit ?? 18)
    this.preloadRadius = Math.max(0, options.preloadRadius ?? 10)
  }

  request(progressOrIndex: number, direction: ScrollDirection = 'stationary', isProgress = false): void {
    if (this.destroyed) return
    const nextIndex = isProgress ? progressToFrame(progressOrIndex, this.frameCount) : Math.min(this.frameCount - 1, Math.max(0, Math.round(progressOrIndex)))
    this.direction = direction
    this.requestedIndex = nextIndex
    const current = this.entries.get(nextIndex)
    if (!current) this.entries.set(nextIndex, { index: nextIndex, status: 'queued', touched: ++this.tick })
    else current.touched = ++this.tick
    this.rebuildPriorityQueue()
    this.drawNearestLoaded()
    this.emitState()
    this.pump()
  }

  requestProgress(progress: number, direction: ScrollDirection): void {
    this.request(progress, direction, true)
  }

  getSnapshot(): FrameCacheSnapshot {
    const values = [...this.entries.values()]
    return {
      requestedIndex: this.requestedIndex,
      renderedIndex: this.renderedIndex,
      frameCount: this.frameCount,
      loadedFrameCount: values.filter((entry) => entry.status === 'loaded').length,
      loadingFrameCount: values.filter((entry) => entry.status === 'loading').length,
      failedFrameCount: values.filter((entry) => entry.status === 'failed').length,
      cacheLimit: this.cacheLimit,
      direction: this.direction,
    }
  }

  destroy(): void {
    this.destroyed = true
    this.queue = []
    this.entries.clear()
  }

  redraw(): void {
    if (this.destroyed) return
    this.renderedIndex = null
    this.drawNearestLoaded()
  }

  private rebuildPriorityQueue(): void {
    const preferred: number[] = [this.requestedIndex]
    const sign = this.direction === 'reverse' ? -1 : 1
    for (let distance = 1; distance <= this.preloadRadius; distance += 1) {
      preferred.push(this.requestedIndex + sign * distance, this.requestedIndex - sign * distance)
    }
    const indices = new Set<number>()
    for (const index of preferred) {
      if (index >= 0 && index < this.frameCount) indices.add(index)
    }
    const nextQueue = [...indices].filter((index) => {
      let entry = this.entries.get(index)
      if (!entry) {
        entry = { index, status: 'queued', touched: ++this.tick }
        this.entries.set(index, entry)
      }
      return entry.status === 'queued'
    })
    this.queue = nextQueue
    this.pruneQueuedOutsideWindow(indices)
  }

  private pruneQueuedOutsideWindow(priority: Set<number>): void {
    for (const [index, entry] of this.entries) {
      if (entry.status === 'queued' && !priority.has(index)) this.entries.delete(index)
    }
  }

  private pump(): void {
    while (!this.destroyed && this.activeCount < this.concurrency && this.queue.length) {
      const index = this.queue.shift()!
      const entry = this.entries.get(index)
      if (!entry || entry.status !== 'queued') continue
      entry.status = 'loading'
      this.activeCount += 1
      this.emitState()
      void this.loadImage(this.sourceForIndex(index), index).then((image) => {
        if (this.destroyed) return
        const currentEntry = this.entries.get(index)
        if (currentEntry?.status !== 'loading') return
        currentEntry.status = 'loaded'
        currentEntry.image = image
        currentEntry.touched = ++this.tick
        this.evictLoadedFrames()
        this.drawNearestLoaded()
        this.emitState()
      }).catch(() => {
        if (this.destroyed) return
        const currentEntry = this.entries.get(index)
        if (currentEntry?.status === 'loading') currentEntry.status = 'failed'
        this.emitState()
      }).finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1)
        if (!this.destroyed) {
          this.pump()
          this.emitState()
        }
      })
    }
  }

  private drawNearestLoaded(): void {
    const loaded = [...this.entries.values()].filter((entry) => entry.status === 'loaded' && entry.image)
    if (!loaded.length) return
    loaded.sort((a, b) => Math.abs(a.index - this.requestedIndex) - Math.abs(b.index - this.requestedIndex) || (this.direction === 'reverse' ? b.index - a.index : a.index - b.index))
    const selected = loaded[0]
    if (!selected.image || selected.index === this.renderedIndex) return
    selected.touched = ++this.tick
    this.renderedIndex = selected.index
    this.onFrame(selected.image, selected.index)
  }

  private evictLoadedFrames(): void {
    const loaded = [...this.entries.values()].filter((entry) => entry.status === 'loaded')
    while (loaded.length > this.cacheLimit) {
      const candidates = loaded.filter((entry) => entry.index !== this.requestedIndex)
      if (!candidates.length) break
      candidates.sort((a, b) => Math.abs(b.index - this.requestedIndex) - Math.abs(a.index - this.requestedIndex) || a.touched - b.touched)
      const oldest = candidates[0]
      this.entries.delete(oldest.index)
      loaded.splice(loaded.indexOf(oldest), 1)
    }
  }

  private emitState(): void {
    this.onState?.(this.getSnapshot())
  }
}

async function loadBrowserImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.decoding = 'async'
  image.loading = 'eager'
  image.src = src
  if (typeof image.decode === 'function') {
    try {
      await image.decode()
    } catch {
      if (!image.complete || image.naturalWidth === 0) throw new Error(`Unable to decode image: ${src}`)
    }
  } else if (!image.complete) {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error(`Unable to load image: ${src}`))
    })
  }
  if (image.naturalWidth === 0 || image.naturalHeight === 0) throw new Error(`Image has no decoded dimensions: ${src}`)
  return image
}
