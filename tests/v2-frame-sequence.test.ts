import { describe, expect, it, vi } from 'vitest'
import {
  FrameSequenceEngine,
  clampProgress,
  imagePathForFrame,
  progressToFrame,
  validateManifest,
} from '../src/v2/frame-sequence'
import type { MangoSequenceManifest } from '../src/v2/frame-sequence'

function sampleManifest(): MangoSequenceManifest {
  const variant = {
    directory: 'v2/mango-transform/desktop', width: 1280, height: 720, quality: 84,
    encoder: 'FFmpeg libwebp', framePattern: 'frame-%04d.webp', frameCount: 5,
    totalBytes: 5000, averageFrameBytes: 1000, largestFrameBytes: 1100,
    firstFramePath: 'v2/mango-transform/desktop/frame-0000.webp',
    finalFramePath: 'v2/mango-transform/desktop/frame-0004.webp',
  }
  return {
    schemaVersion: 1, generatedWith: 'test',
    source: { path: 'source.mp4', sha256: 'abc', width: 1280, height: 720, durationSeconds: 1, frameRate: { numerator: 24, denominator: 1, value: 24 }, frameCount: 5 },
    sequence: { framePattern: 'frame-%04d.webp', indexBase: 0, extraction: 'test', variants: { desktop: variant, mobile: { ...variant, directory: 'v2/mango-transform/mobile' } } },
  }
}

describe('scroll progress mapping', () => {
  it('clamps progress and handles non-finite values', () => {
    expect(clampProgress(-0.2)).toBe(0)
    expect(clampProgress(1.2)).toBe(1)
    expect(clampProgress(Number.NaN)).toBe(0)
    expect(clampProgress(Number.POSITIVE_INFINITY)).toBe(0)
  })

  it('maps the first, final, reverse and intermediate frames with zero-based indexing', () => {
    expect(progressToFrame(0, 145)).toBe(0)
    expect(progressToFrame(1, 145)).toBe(144)
    expect(progressToFrame(0.75, 145)).toBe(108)
    expect(progressToFrame(0.25, 145)).toBe(36)
    expect(progressToFrame(-1, 145)).toBe(0)
    expect(progressToFrame(2, 145)).toBe(144)
    expect(() => progressToFrame(0, 0)).toThrow(RangeError)
  })
})

describe('sequence manifest', () => {
  it('validates desktop and mobile metadata', () => {
    expect(() => validateManifest(sampleManifest())).not.toThrow()
  })

  it('rejects mismatched frame counts and resolves endpoint paths', () => {
    const invalid = sampleManifest()
    invalid.sequence.variants.mobile.frameCount = 4
    expect(() => validateManifest(invalid)).toThrow(/frame metadata/)
    const desktop = sampleManifest().sequence.variants.desktop
    expect(imagePathForFrame(desktop, 0)).toContain('frame-0000.webp')
    expect(imagePathForFrame(desktop, 99)).toContain('frame-0004.webp')
  })
})

describe('frame cache and stale requests', () => {
  it('prevents duplicate loads and keeps the cache bounded', async () => {
    const requested: number[] = []
    const engine = new FrameSequenceEngine({
      frameCount: 12, sourceForIndex: (index) => `frame-${index}`,
      onFrame: vi.fn(), loadImage: async (_src, index) => { requested.push(index); return { naturalWidth: 1280, naturalHeight: 720 } },
      concurrency: 4, cacheLimit: 3, preloadRadius: 4,
    })
    engine.request(0)
    engine.request(0)
    await vi.waitFor(() => expect(engine.getSnapshot().loadedFrameCount).toBeGreaterThan(0))
    await vi.waitFor(() => expect(engine.getSnapshot().loadingFrameCount).toBe(0))
    expect(requested.filter((index) => index === 0)).toHaveLength(1)
    expect(engine.getSnapshot().loadedFrameCount).toBeLessThanOrEqual(3)
    engine.destroy()
  })

  it('does not let an old asynchronous frame overwrite the current requested frame', async () => {
    const resolvers = new Map<number, (image: { naturalWidth: number; naturalHeight: number }) => void>()
    const rendered: number[] = []
    const engine = new FrameSequenceEngine({
      frameCount: 10, sourceForIndex: (index) => `frame-${index}`,
      onFrame: (_image, index) => rendered.push(index),
      loadImage: async (_src, index) => new Promise((resolve) => resolvers.set(index, resolve)),
      concurrency: 2, cacheLimit: 4, preloadRadius: 0,
    })
    engine.request(8, 'forward')
    await vi.waitFor(() => expect(resolvers.has(8)).toBe(true))
    engine.request(1, 'reverse')
    await vi.waitFor(() => expect(resolvers.has(1)).toBe(true))
    resolvers.get(1)!({ naturalWidth: 1280, naturalHeight: 720 })
    await vi.waitFor(() => expect(engine.getSnapshot().renderedIndex).toBe(1))
    resolvers.get(8)!({ naturalWidth: 1280, naturalHeight: 720 })
    await vi.waitFor(() => expect(engine.getSnapshot().loadedFrameCount).toBe(2))
    expect(engine.getSnapshot().requestedIndex).toBe(1)
    expect(engine.getSnapshot().renderedIndex).toBe(1)
    expect(rendered.at(-1)).toBe(1)
    engine.destroy()
  })
})
