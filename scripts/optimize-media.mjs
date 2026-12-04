import { mkdir, stat } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { basename, join } from 'node:path'

const images = [
  '01-fresh-mangoes', '02-mango-preparation', '03-secret-spices',
  '04-golden-oil', '05-ammamma-recipe', '06-product-reveal', 'logo',
]
const videos = [
  '01-fresh-mangoes', '02-mango-preparation', '03-secret-spices',
  '04-golden-oil', '05-ammamma-recipe', '06-product-reveal',
]
const imageOut = 'public/media'
const videoOut = 'public/media/video'

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`)))
  })
}

async function isCurrent(output, source) {
  try {
    return (await stat(output)).mtimeMs >= source.mtimeMs
  } catch {
    return false
  }
}

async function optimizeImage(name) {
  const input = `Images/${name}.png`
  const output = join(imageOut, `${name}.webp`)
  const source = await stat(input)
  if (!(await isCurrent(output, source))) {
    await run(['-y', '-v', 'error', '-i', input, '-frames:v', '1', '-map_metadata', '-1', '-c:v', 'libwebp', '-q:v', '88', '-compression_level', '6', output])
    const result = await stat(output)
    console.log(`${basename(output)}  ${source.size} → ${result.size} bytes`)
  }
  for (const width of [400, 800]) {
    const responsive = join(imageOut, `${name}-${width}.webp`)
    if (await isCurrent(responsive, source)) continue
    await run(['-y', '-v', 'error', '-i', input, '-frames:v', '1', '-vf', `scale=${width}:-2:flags=lanczos`, '-map_metadata', '-1', '-c:v', 'libwebp', '-q:v', '88', '-compression_level', '6', responsive])
    const result = await stat(responsive)
    console.log(`${basename(responsive)}  ${source.size} → ${result.size} bytes`)
  }
}

async function optimizeVideo(name) {
  const input = `Videos/${name}.mp4`
  const output = join(videoOut, `${name}.mp4`)
  const source = await stat(input)
  if (await isCurrent(output, source)) return
  await run([
    '-y', '-v', 'error', '-i', input, '-map', '0:v:0', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-g', '48', '-keyint_min', '48', '-sc_threshold', '0', '-force_key_frames', 'expr:gte(t,n_forced*2)',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-map_metadata', '-1', output,
  ])
  const result = await stat(output)
  console.log(`${basename(output)}  ${source.size} → ${result.size} bytes`)
}

await mkdir(imageOut, { recursive: true })
await mkdir(videoOut, { recursive: true })
await Promise.all(images.map(optimizeImage))
await Promise.all(videos.map(optimizeVideo))
