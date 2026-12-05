import React from 'react'
import ReactDOM from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { publicAsset } from './assets'

const App = lazy(() => import('./App'))
const V2Prototype = lazy(() => import('./v2/Prototype'))
const V2Experience = lazy(() => import('./v2/Experience'))
const base = import.meta.env.BASE_URL
const relativePath = window.location.pathname.startsWith(base)
  ? `/${window.location.pathname.slice(base.length)}`
  : window.location.pathname
const normalizedPath = relativePath.replace(/\/+$/, '') || '/'
const isV2Prototype = normalizedPath === '/v2/prototype'
const isV1Store = normalizedPath === '/v1'
if (isV2Prototype || !isV1Store) {
  document.documentElement.style.scrollBehavior = isV2Prototype || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  document.body.classList.add('v2-route-body')
  document.body.style.margin = '0'
  document.body.style.minWidth = '320px'
  document.body.style.backgroundColor = isV2Prototype ? '#7b1f0e' : '#f7ebd7'
} else {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f7ebd7')
  document.querySelector('meta[name="description"]')?.setAttribute(
    'content',
    "A jar full of memories. Discover the timeless taste of Andhra Avakaya, inspired by Ammamma's kitchen.",
  )
  document.title = "AMMAMMA'S — A Jar Full of Memories"
}

function addImagePreload(href: string, media?: string, imageSrcset?: string, imageSizes?: string) {
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.href = href
  link.fetchPriority = 'high'
  if (media) link.media = media
  if (imageSrcset) link.setAttribute('imagesrcset', imageSrcset)
  if (imageSizes) link.setAttribute('imagesizes', imageSizes)
  document.head.append(link)
}

if (isV2Prototype) {
  addImagePreload(publicAsset('v2/mango-transform/mobile/frame-0000.webp'), '(max-width: 700px)')
  addImagePreload(publicAsset('v2/mango-transform/desktop/frame-0000.webp'), '(min-width: 701px)')
} else if (isV1Store) {
  const imagePath = 'media/06-product-reveal.webp'
  const stem = publicAsset('media/06-product-reveal')
  addImagePreload(
    publicAsset(imagePath),
    undefined,
    `${stem}-400.webp 400w, ${stem}-800.webp 800w, ${publicAsset(imagePath)} 1670w`,
    '(max-width: 760px) calc(100vw - 44px), 55vw',
  )
} else {
  addImagePreload(publicAsset('v2/story/posters/03-crate-start.webp'))
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isV2Prototype
      ? <Suspense fallback={<div className="v2-route-loading" aria-label="Loading prototype" style={{ minHeight: '100svh', background: '#7b1f0e' }} />}><V2Prototype /></Suspense>
      : isV1Store
        ? <Suspense fallback={null}><App /></Suspense>
        : <Suspense fallback={<div className="v2-experience-loading" aria-label="Loading AMMAMMA'S" style={{ minHeight: '100svh', background: '#f7ebd7' }} />}><V2Experience /></Suspense>}
  </React.StrictMode>,
)
