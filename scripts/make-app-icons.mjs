// Makes the icons in public/icons/ from public/logo.png: the ones phones and
// computers show for Feast Planner once it's installed, and the ones its
// notifications show. Run it again when the logo changes:
//
//   node scripts/make-app-icons.mjs
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const LOGO = path.resolve('public/logo.png')
const OUT = path.resolve('public/icons')

// The page's colour, from the dark tokens in src/app/globals.css, behind the
// logo where an icon can't be see-through
const PAGE = '#0e2235'

// How much of an icon the logo fills, leaving a little room around it
const ANY_FILL = 0.9
const APPLE_FILL = 0.84

// The logo’s few flat colours fit a palette, which makes the files about a
// third of the size
const PNG = { palette: true, quality: 95, compressionLevel: 9 }

// A maskable icon can be cut to any shape that keeps the circle in its middle
// four-fifths across, so all of the logo goes inside that, with a margin
const MASKABLE_SAFE_RADIUS = 0.4 * 0.95

// Android draws a notification's badge in one colour from its opacity alone,
// so the badge is the logo's dark outline, thickened a little to show small
const BADGE_SIZE = 72
const BADGE_PADDING = 4
const BADGE_WORKING_SCALE = 4
const BADGE_THICKEN = 2

/** The logo, cut to what's drawn, as raw pixels with their opacity. */
async function readLogo() {
  const { data, info } = await sharp(LOGO)
    .ensureAlpha()
    .trim({ threshold: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

const rawImage = ({ data, width, height }, channels = 4) =>
  sharp(data, { raw: { width, height, channels } })

/** The logo in a square of `size`, filling `fill` of it, on `background`. */
function logoIcon(logo, size, fill, background) {
  const inner = Math.round(size * fill)
  const clear = { r: 0, g: 0, b: 0, alpha: 0 }
  const resized = rawImage(logo)
    .resize(inner, inner, { fit: 'contain', background: clear })
    .png()

  return resized.toBuffer().then(input =>
    sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: background ?? clear,
      },
    })
      .composite([{ input, gravity: 'centre' }])
      .png(PNG),
  )
}

/**
 * The farthest any of the logo is from its middle, as a share of its larger
 * side, so it can be sized to fit inside a circle.
 */
function logoReach({ data, width, height }) {
  const middleX = width / 2
  const middleY = height / 2
  let farthest = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] < 16) continue
      farthest = Math.max(farthest, Math.hypot(x - middleX, y - middleY))
    }
  }
  return farthest / Math.max(width, height)
}

// How dark a pixel is, from 0 for the cream and white parts to 1 for the
// navy outline, times how opaque it is
function outlineStrength(data, index) {
  const [red, green, blue, alpha] = data.subarray(index, index + 4)
  const lightness = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  const darkness = Math.min(1, Math.max(0, (160 - lightness) / 80))
  return Math.round(alpha * darkness)
}

// Each pixel takes the strongest within `radius`, which thickens the lines
function thicken(mask, size, radius) {
  const out = Buffer.alloc(mask.length)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let strongest = 0
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const [nearX, nearY] = [x + dx, y + dy]
          const inside =
            nearX >= 0 && nearY >= 0 && nearX < size && nearY < size
          if (!inside || dx * dx + dy * dy > radius * radius + radius) continue
          strongest = Math.max(strongest, mask[nearY * size + nearX])
        }
      }
      out[y * size + x] = strongest
    }
  }
  return out
}

/** The badge: white where the logo's outline is, see-through elsewhere. */
async function badge(logo) {
  const outline = Buffer.alloc(logo.width * logo.height)
  for (let pixel = 0; pixel < outline.length; pixel += 1) {
    outline[pixel] = outlineStrength(logo.data, pixel * 4)
  }

  const inner = BADGE_SIZE - BADGE_PADDING * 2
  const working = inner * BADGE_WORKING_SCALE
  const mask = await rawImage({ ...logo, data: outline }, 1)
    .resize(working, working, { fit: 'contain', background: '#000' })
    .extractChannel(0)
    .raw()
    .toBuffer()
  const opacity = await rawImage(
    {
      data: thicken(mask, working, BADGE_THICKEN),
      width: working,
      height: working,
    },
    1,
  )
    .resize(inner, inner)
    .extend({
      top: BADGE_PADDING,
      bottom: BADGE_PADDING,
      left: BADGE_PADDING,
      right: BADGE_PADDING,
      background: '#000',
    })
    .extractChannel(0)
    .raw()
    .toBuffer()

  const white = Buffer.alloc(BADGE_SIZE * BADGE_SIZE * 4, 255)
  for (const [pixel, alpha] of opacity.entries()) {
    white[pixel * 4 + 3] = alpha
  }
  return rawImage({ data: white, width: BADGE_SIZE, height: BADGE_SIZE }).png(
    PNG,
  )
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  const logo = await readLogo()
  const maskableFill = MASKABLE_SAFE_RADIUS / logoReach(logo)

  const icons = {
    // For browsers and computers, which show them as they are
    'icon-192.png': logoIcon(logo, 192, ANY_FILL),
    'icon-512.png': logoIcon(logo, 512, ANY_FILL),
    // For Android, which cuts its own shape from the whole square
    'icon-maskable-512.png': logoIcon(logo, 512, maskableFill, PAGE),
    // For iPhones, which put a see-through icon on black
    'apple-touch-icon.png': logoIcon(logo, 180, APPLE_FILL, PAGE),
    'badge-72.png': badge(logo),
  }

  for (const [name, made] of Object.entries(icons)) {
    const image = await made
    await image.toFile(path.join(OUT, name))
    console.warn(`Made public/icons/${name}`)
  }
}

await main()
