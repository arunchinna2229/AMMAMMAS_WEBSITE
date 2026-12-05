import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { basename, join, parse, resolve } from 'node:path'

const root = process.cwd()
const sourceVideos = resolve(root, 'V2_Assets/Videos')
const sourceFrames = resolve(root, 'V2_Assets/Keyframes')
const outputRoot = resolve(root, 'public/v2/story')
const posterOutput = join(outputRoot, 'posters')
const videoOutput = join(outputRoot, 'videos')

mkdirSync(posterOutput, { recursive: true })
mkdirSync(videoOutput, { recursive: true })

function isCurrent(source, output) {
  return existsSync(output) && statSync(output).mtimeMs >= statSync(source).mtimeMs
}

function runFfmpeg(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
}

const frames = readdirSync(sourceFrames).filter((name) => name.toLowerCase().endsWith('.png')).sort()
for (const frame of frames) {
  const source = join(sourceFrames, frame)
  const output = join(posterOutput, parse(frame).name + '.webp')
  if (isCurrent(source, output)) continue
  runFfmpeg([
    '-i', source,
    '-vf', "scale=w='min(1440,iw)':h=-2:flags=lanczos",
    '-frames:v', '1',
    '-c:v', 'libwebp',
    '-quality', '84',
    '-compression_level', '6',
    output,
  ])
  console.log('Optimized poster ' + basename(output))
}

const videos = readdirSync(sourceVideos).filter((name) => name.toLowerCase().endsWith('.mp4')).sort()
for (const video of videos) {
  const source = join(sourceVideos, video)
  const output = join(videoOutput, video)
  if (isCurrent(source, output)) continue
  runFfmpeg([
    '-i', source,
    '-map', '0:v:0',
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '25',
    '-pix_fmt', 'yuv420p',
    '-an',
    '-movflags', '+faststart',
    output,
  ])
  console.log('Optimized film ' + basename(output))
}

console.log('V2 story media ready: ' + frames.length + ' posters, ' + videos.length + ' films.')
