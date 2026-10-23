// Builds the Chrome extension, for the Feast Planner in extension/ or another
// one such as a preview or localhost, and zips it for the Chrome Web Store:
//
//   npm run extension
//   npm run extension -- --url http://localhost:3000
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'

// What the extension needs to run, without its tests and notes
const FILES = [
  'background.js',
  'capture.js',
  'feast-planner.js',
  'icons',
  'popup.css',
  'popup.html',
  'popup.js',
  'quick-add.js',
]

/**
 * The origin of a Feast Planner the extension can save to. It has to be
 * https, except on this computer.
 *
 * @param {string} address
 */
export function feastPlannerOrigin(address) {
  const url = new URL(address)
  const local = ['localhost', '127.0.0.1'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new Error("Feast Planner's address has to start with https://")
  }
  return url.origin
}

/** The Feast Planner an extension's manifest saves to. */
export function addressOf(manifest) {
  return manifest.host_permissions[0].replace(/\/\*$/, '')
}

/**
 * Copies the extension in `source` to `out`, saving recipes to the
 * Feast Planner at `address`.
 *
 * @param {{ source: string, out: string, address?: string }} options
 */
export function buildExtension({ source, out, address }) {
  const manifest = JSON.parse(
    readFileSync(path.join(source, 'manifest.json'), 'utf8'),
  )
  const origin = feastPlannerOrigin(address ?? addressOf(manifest))
  const pages = [`${origin}/*`]

  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const file of FILES) {
    cpSync(path.join(source, file), path.join(out, file), { recursive: true })
  }

  /* eslint-disable camelcase -- Chrome's names for them */
  const built = {
    ...manifest,
    host_permissions: pages,
    content_scripts: manifest.content_scripts.map(script => ({
      ...script,
      matches: pages,
    })),
  }
  /* eslint-enable camelcase */
  writeFileSync(
    path.join(out, 'manifest.json'),
    `${JSON.stringify(built, undefined, 2)}\n`,
  )
  writeFileSync(
    path.join(out, 'config.js'),
    `/** The Feast Planner the extension saves recipes to. */\nexport const FEAST_PLANNER = ${JSON.stringify(origin)}\n`,
  )
  return { origin, version: built.version }
}

// The CRC-32 zip files check (polynomial 0xEDB88320)
const CRC_TABLE = Array.from({ length: 256 }, (_, byte) => {
  let crc = byte
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? 3_988_292_384 ^ (crc >>> 1) : crc >>> 1
  }
  return crc >>> 0
})

const ALL_BITS = 2 ** 32 - 1

function crc32(data) {
  let crc = ALL_BITS
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8)
  return (crc ^ ALL_BITS) >>> 0
}

// Every file in a folder, by its path inside it
function filesIn(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true })
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry =>
      entry.isDirectory()
        ? filesIn(path.join(folder, entry.name), `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    )
}

// Each zip record starts with one of these
const LOCAL_FILE = Buffer.from('PK\u0003\u0004', 'latin1')
const LISTED_FILE = Buffer.from('PK\u0001\u0002', 'latin1')
const LISTING_END = Buffer.from('PK\u0005\u0006', 'latin1')

// A zip record: its signature, then little-endian [value, bytes] fields
function record(signature, fields) {
  const buffer = Buffer.alloc(
    fields.reduce((size, [, bytes]) => size + bytes, 0),
  )
  let at = 0
  for (const [value, bytes] of fields) {
    if (bytes === 2) buffer.writeUInt16LE(value, at)
    else buffer.writeUInt32LE(value, at)
    at += bytes
  }
  return Buffer.concat([signature, buffer])
}

const VERSION = 20 // 2.0, the first with deflate
const UTF8_NAMES = 2 ** 11
const DEFLATE = 8
// 1 January 1980 at midnight, so the same files always zip the same
const DATE = (1 << 5) | 1

/**
 * Zips a folder, as the Chrome Web Store takes extensions.
 *
 * @param {string} folder
 * @param {string} file
 */
export function zipFolder(folder, file) {
  const entries = []
  const listing = []
  let offset = 0

  for (const name of filesIn(folder)) {
    const data = readFileSync(path.join(folder, name))
    const packed = deflateRawSync(data)
    const nameBytes = Buffer.from(name)
    const about = [
      [VERSION, 2],
      [UTF8_NAMES, 2],
      [DEFLATE, 2],
      [0, 2],
      [DATE, 2],
      [crc32(data), 4],
      [packed.length, 4],
      [data.length, 4],
      [nameBytes.length, 2],
      [0, 2],
    ]
    const local = record(LOCAL_FILE, about)
    entries.push(local, nameBytes, packed)
    listing.push(
      record(LISTED_FILE, [
        [VERSION, 2],
        ...about,
        // No comment, the first disk, no attributes, then where it starts
        [0, 2],
        [0, 2],
        [0, 2],
        [0, 4],
        [offset, 4],
      ]),
      nameBytes,
    )
    offset += local.length + nameBytes.length + packed.length
  }

  const listed = Buffer.concat(listing)
  const count = listing.length / 2
  const end = record(LISTING_END, [
    [0, 2],
    [0, 2],
    [count, 2],
    [count, 2],
    [listed.length, 4],
    [offset, 4],
    [0, 2],
  ])
  writeFileSync(file, Buffer.concat([...entries, listed, end]))
}

function main() {
  const args = process.argv.slice(2)
  const at = args.indexOf('--url')
  const address = at === -1 ? undefined : args[at + 1]

  const source = path.resolve('extension')
  const dist = path.join(source, 'dist')
  const out = path.join(dist, 'unpacked')
  const { origin, version } = buildExtension({ source, out, address })
  const zip = path.join(dist, `feast-planner-${version}.zip`)
  zipFolder(out, zip)

  console.warn(
    [
      `Built the extension for ${origin}:`,
      `  ${path.relative(process.cwd(), out)}  to load unpacked in chrome://extensions`,
      `  ${path.relative(process.cwd(), zip)}  to upload to the Chrome Web Store`,
    ].join('\n'),
  )
}

if (process.argv[1]?.endsWith('build-extension.mjs')) main()
