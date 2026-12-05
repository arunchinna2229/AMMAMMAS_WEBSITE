import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { publicAsset } from '../assets'

type CinematicStageProps = {
  number: string
  title: string
  copy: string
  video: string
  poster: string
  posterAlt: string
  nextPoster: string
  tone: string
  reducedMotion: boolean
  hero?: boolean
  id?: string
}

function drawContainedFrame(context: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number, portraitCrop: boolean) {
  const scale = portraitCrop
    ? Math.max(width / video.videoWidth, height / video.videoHeight)
    : Math.min(width / video.videoWidth, height / video.videoHeight)
  const drawWidth = video.videoWidth * scale
  const drawHeight = video.videoHeight * scale
  context.drawImage(video, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
}

function drawAmbientFrame(context: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number) {
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight)
  const drawWidth = video.videoWidth * scale
  const drawHeight = video.videoHeight * scale
  const bleed = Math.min(width, height) * 0.04
  context.filter = 'blur(30px) saturate(1.08) brightness(.62)'
  context.drawImage(video, (width - drawWidth) / 2 - bleed, (height - drawHeight) / 2 - bleed, drawWidth + bleed * 2, drawHeight + bleed * 2)
  context.filter = 'none'
  context.fillStyle = 'rgba(42, 24, 19, .2)'
  context.fillRect(0, 0, width, height)
}

export default function CinematicStage({
  number,
  title,
  copy,
  video,
  poster: posterName,
  posterAlt,
  nextPoster,
  tone,
  reducedMotion,
  hero = false,
  id,
}: CinematicStageProps) {
  const sceneRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [near, setNear] = useState(false)
  const [frameReady, setFrameReady] = useState(false)
  const posterUrl = publicAsset(`v2/story/posters/${posterName}.webp`)
  const nextPosterUrl = publicAsset(`v2/story/posters/${nextPoster}.webp`)
  const videoUrl = publicAsset(`v2/story/videos/${video}`)
  const headingId = `v2-scene-${number}-title`

  const paintFrame = useCallback(() => {
    const canvas = canvasRef.current
    const source = videoRef.current
    if (!canvas || !source || source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !source.videoWidth || !source.videoHeight) return
    const bounds = canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const width = Math.max(1, Math.round(bounds.width * dpr))
    const height = Math.max(1, Math.round(bounds.height * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) return
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.fillStyle = tone
    context.fillRect(0, 0, width, height)
    drawAmbientFrame(context, source, width, height)
    const portraitCrop = window.matchMedia('(max-width: 820px) and (orientation: portrait)').matches
    drawContainedFrame(context, source, width, height, portraitCrop)
    const progress = Number.parseFloat(getComputedStyle(sceneRef.current!).getPropertyValue('--scene-progress')) || 0
    stageRef.current?.classList.toggle('is-moving', progress > 0.012 && source.currentTime > 0.035 && !source.seeking)
    setFrameReady(true)
  }, [tone])

  useEffect(() => {
    const section = sceneRef.current
    if (!section || reducedMotion) return
    const observer = new IntersectionObserver(([entry]) => {
      setNear(entry.isIntersecting)
      if (!entry.isIntersecting) {
        const canvas = canvasRef.current
        if (canvas) {
          canvas.width = 0
          canvas.height = 0
        }
        setFrameReady(false)
      }
    }, { rootMargin: `${Math.max(500, Math.round(window.innerHeight * 0.9))}px 0px`, threshold: 0.01 })
    observer.observe(section)
    return () => observer.disconnect()
  }, [reducedMotion])

  useEffect(() => {
    const section = sceneRef.current
    const stage = stageRef.current
    const source = videoRef.current
    if (!section || !stage || !source || reducedMotion || !near) return

    let frameRequest = 0
    const updateFromScroll = () => {
      if (frameRequest) return
      frameRequest = window.requestAnimationFrame(() => {
        frameRequest = 0
        const stageHeight = stage.getBoundingClientRect().height || window.innerHeight
        const scrollRange = Math.max(1, section.offsetHeight - stageHeight)
        const progress = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / scrollRange))
        const copyOpacity = progress < 0.16 ? 1 : Math.max(0, Math.min(1, (0.42 - progress) / 0.26))
        const transitionOpacity = Math.max(0, Math.min(1, (progress - 0.9) * 10))
        section.style.setProperty('--scene-progress', progress.toFixed(4))
        section.style.setProperty('--copy-opacity', copyOpacity.toFixed(3))
        section.style.setProperty('--transition-opacity', transitionOpacity.toFixed(3))

        if (progress <= 0.012) stage.classList.remove('is-moving')

        if (source.readyState < HTMLMediaElement.HAVE_METADATA || !Number.isFinite(source.duration)) return
        const finalFrameTime = Math.max(0, source.duration - 1 / 24)
        const targetTime = finalFrameTime * progress
        if (Math.abs(source.currentTime - targetTime) < 0.025) {
          paintFrame()
          return
        }
        try {
          source.currentTime = targetTime
        } catch {
          // Keep the last decoded canvas frame while the browser makes this seek available.
        }
      })
    }
    const resizeCanvas = () => paintFrame()

    const resizeObserver = new ResizeObserver(resizeCanvas)
    resizeObserver.observe(stage)
    source.addEventListener('loadedmetadata', updateFromScroll)
    source.addEventListener('loadeddata', paintFrame)
    source.addEventListener('seeked', paintFrame)
    source.addEventListener('resize', resizeCanvas)
    window.addEventListener('scroll', updateFromScroll, { passive: true })
    window.addEventListener('resize', updateFromScroll)
    updateFromScroll()

    return () => {
      source.removeEventListener('loadedmetadata', updateFromScroll)
      source.removeEventListener('loadeddata', paintFrame)
      source.removeEventListener('seeked', paintFrame)
      source.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('scroll', updateFromScroll)
      window.removeEventListener('resize', updateFromScroll)
      resizeObserver.disconnect()
      if (frameRequest) window.cancelAnimationFrame(frameRequest)
      source.pause()
    }
  }, [near, paintFrame, reducedMotion])

  return (
    <section
      ref={sceneRef}
      className={'v2-cinematic-scene' + (hero ? ' is-opening-scene' : '')}
      id={id}
      data-v2-scene={number}
      aria-labelledby={headingId}
      aria-description={posterAlt}
      style={{ '--scene-tone': tone } as CSSProperties}
    >
      <div className={'v2-cinema-stage' + (frameReady ? ' has-frame' : '')} ref={stageRef}>
        <img
          className="v2-cinema-ambient"
          src={posterUrl}
          alt=""
          aria-hidden="true"
          loading={hero ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={hero ? 'high' : 'auto'}
        />
        <canvas className={'v2-cinema-canvas' + (frameReady ? ' is-ready' : '')} ref={canvasRef} aria-hidden="true" />
        <img className="v2-cinema-poster" src={posterUrl} alt="" aria-hidden="true" loading={hero ? 'eager' : 'lazy'} decoding="async" />
        <img className="v2-cinema-transition" src={nextPosterUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" />
        {!reducedMotion && near && (
          <video
            ref={videoRef}
            className="v2-cinema-source"
            src={videoUrl}
            poster={posterUrl}
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
            data-scroll-controlled="true"
            data-scene-video={number}
            onLoadedData={paintFrame}
            onSeeked={paintFrame}
          />
        )}
        <div className="v2-cinema-shade" aria-hidden="true" />
        <div className="v2-cinema-copy">
          <p className="v2-cinema-kicker">{hero ? 'CLASSIC ANDHRA AVAKAYA' : 'FROM AMMAMMA’S KITCHEN'}</p>
          {hero
            ? <h1 id={headingId}>{title}</h1>
            : <h2 id={headingId}>{title}</h2>}
          <p className="v2-cinema-line">{copy}</p>
        </div>
        {hero && <a className="v2-cinema-cue" href="#chapter-02">Scroll to follow <span aria-hidden="true">↓</span></a>}
      </div>
    </section>
  )
}
