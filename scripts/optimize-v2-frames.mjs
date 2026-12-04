import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRelative = 'V2_Assets/Videos/01-mango-transformation.mp4'
const source = join(root, sourceRelative)
const outputRoot = join(root, 'public/v2/mango-transform')
const sourceManifest = join(root, 'src/v2/manifest.json')
const framePattern = 'frame-%04d.webp'
const variants = [
  { name: 'desktop', width: 1280, quality: 84 },
  { name: 'mobile', width: 960, quality: 84 },
]

async function command(program, args) {
  try {
    const result = await execFileAsync(program, args, { cwd: root, maxBuffer: 4 * 1024 * 1024 })
    return result.stdout
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`${program} failed: ${detail}`)
  }
}

async function sha256(path) {
  const bytes = await readFile(path)
  return createHash('sha256').update(bytes).digest('hex')
}

async function removeGeneratedFrames(directory) {
  await mkdir(directory, { recursive: true })
  const files = await readdir(directory)
  await Promise.all(files.filter((file) => /^frame-\d{4}\.webp$/.test(file)).map((file) => import('node:fs/promises').then(({ rm }) => rm(join(directory, file)))))
}

async function generateVariant(info, frameCount) {
  const directory = join(outputRoot, info.name)
  await removeGeneratedFrames(directory)
  const output = join(directory, framePattern)
  await command('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', source,
    '-map', '0:v:0', '-an', '-vf', `scale=${info.width}:-2:flags=lanczos`,
    '-fps_mode', 'passthrough', '-frames:v', String(frameCount), '-map_metadata', '-1',
    '-c:v', 'libwebp', '-q:v', String(info.quality), '-compression_level', '6',
    '-start_number', '0', output,
  ])
  const files = (await readdir(directory)).filter((file) => /^frame-\d{4}\.webp$/.test(file)).sort()
  if (files.length !== frameCount) throw new Error(`${info.name} generated ${files.length} frames; expected ${frameCount}`)
  const sizes = await Promise.all(files.map(async (file) => (await stat(join(directory, file))).size))
  const actual = JSON.parse(await command('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', join(directory, files[0]),
  ]))
  const width = Number(actual.streams?.[0]?.width)
  const height = Number(actual.streams?.[0]?.height)
  return {
    directory: `v2/mango-transform/${info.name}`,
    width,
    height,
    quality: info.quality,
    encoder: 'FFmpeg libwebp, compression level 6',
    framePattern,
    frameCount: files.length,
    totalBytes: sizes.reduce((sum, size) => sum + size, 0),
    averageFrameBytes: Math.round(sizes.reduce((sum, size) => sum + size, 0) / sizes.length),
    largestFrameBytes: Math.max(...sizes),
    firstFramePath: `v2/mango-transform/${info.name}/${files[0]}`,
    finalFramePath: `v2/mango-transform/${info.name}/${files.at(-1)}`,
  }
}

const probe = JSON.parse(await command('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-count_frames',
  '-show_entries', 'stream=width,height,avg_frame_rate,r_frame_rate,nb_frames,nb_read_frames,duration:format=duration,size',
  '-of', 'json', source,
]))
const stream = probe.streams?.[0]
if (!stream) throw new Error(`No video stream found in ${sourceRelative}`)
const frameCount = Number(stream.nb_read_frames || stream.nb_frames)
if (!Number.isInteger(frameCount) || frameCount < 1) throw new Error('FFprobe did not report a usable frame count')
const [rateNumerator, rateDenominator] = String(stream.avg_frame_rate || stream.r_frame_rate).split('/').map(Number)
const variantsReport = {}
for (const variant of variants) variantsReport[variant.name] = await generateVariant(variant, frameCount)

const manifest = {
  schemaVersion: 1,
  generatedWith: 'npm run media:v2:frames',
  source: {
    path: sourceRelative,
    sha256: await sha256(source),
    width: Number(stream.width),
    height: Number(stream.height),
    durationSeconds: Number(stream.duration || probe.format?.duration),
    frameRate: { numerator: rateNumerator, denominator: rateDenominator, value: rateNumerator / rateDenominator },
    frameCount,
  },
  sequence: {
    framePattern,
    indexBase: 0,
    extraction: 'FFmpeg passthrough frame extraction; no interpolation or frame-rate conversion',
    variants: variantsReport,
  },
}

const json = `${JSON.stringify(manifest, null, 2)}\n`
for (const path of [join(outputRoot, 'manifest.json'), sourceManifest]) {
  await mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.tmp`
  await writeFile(temporary, json)
  await rename(temporary, path)
}

console.log(`Source SHA-256: ${manifest.source.sha256}`)
console.log(`Source: ${manifest.source.width}×${manifest.source.height}, ${manifest.source.frameRate.value} fps, ${manifest.source.durationSeconds.toFixed(3)} s, ${frameCount} frames`)
for (const [name, variant] of Object.entries(variantsReport)) {
  console.log(`${name}: ${variant.width}×${variant.height}, quality ${variant.quality}, ${variant.totalBytes} bytes total (${variant.averageFrameBytes} average, ${variant.largestFrameBytes} largest)`)
}
