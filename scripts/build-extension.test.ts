/** @jest-environment node */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { FEAST_PLANNER } from '../extension/config.js'
import manifest from '../extension/manifest.json'
import {
  addressOf,
  buildExtension,
  feastPlannerOrigin,
  zipFolder,
} from './build-extension.mjs'

const source = path.resolve('extension')
let out: string

beforeEach(() => {
  out = mkdtempSync(path.join(tmpdir(), 'feast-planner-extension-'))
})

afterEach(() => {
  rmSync(out, { recursive: true, force: true })
})

const read = (file: string) => readFileSync(path.join(out, file), 'utf8')

// The files in a zip, read back from it
function unzip(file: string) {
  const zip = readFileSync(file)
  const files: Record<string, Buffer> = {}
  let at = 0
  while (zip.toString('latin1', at, at + 4) === 'PK\u0003\u0004') {
    const size = zip.readUInt32LE(at + 18)
    const nameLength = zip.readUInt16LE(at + 26)
    const start = at + 30 + nameLength + zip.readUInt16LE(at + 28)
    const name = zip.toString('utf8', at + 30, at + 30 + nameLength)
    files[name] = inflateRawSync(zip.subarray(start, start + size))
    at = start + size
  }
  return files
}

describe('scripts/build-extension', () => {
  it('saves to the same Feast Planner everywhere in the extension', () => {
    expect(addressOf(manifest)).toBe(FEAST_PLANNER)
    expect(manifest.content_scripts[0].matches).toEqual(
      manifest.host_permissions,
    )
  })

  it('builds the extension for another Feast Planner', () => {
    const { origin } = buildExtension({
      source,
      out,
      address: 'https://preview.example.com/my-recipes',
    })

    expect(origin).toBe('https://preview.example.com')
    const built = JSON.parse(read('manifest.json'))
    expect(built.host_permissions).toEqual(['https://preview.example.com/*'])
    expect(built.content_scripts[0].matches).toEqual([
      'https://preview.example.com/*',
    ])
    expect(built.version).toBe(manifest.version)
    expect(read('config.js')).toContain(
      'export const FEAST_PLANNER = "https://preview.example.com"',
    )
    expect(read('background.js')).toBe(
      readFileSync(path.join(source, 'background.js'), 'utf8'),
    )
    expect(existsSync(path.join(out, 'icons', 'icon-128.png'))).toBe(true)
    // Without its tests
    expect(existsSync(path.join(out, 'capture.test.ts'))).toBe(false)
  })

  it('builds for the Feast Planner in its manifest by default', () => {
    const { origin } = buildExtension({ source, out })

    expect(origin).toBe('https://www.feastplanner.app')
  })

  it.each([
    ['http://localhost:3000/', 'http://localhost:3000'],
    ['https://feast.example.com', 'https://feast.example.com'],
  ])('saves to %s', (address, origin) => {
    expect(feastPlannerOrigin(address)).toBe(origin)
  })

  it('won’t save to an address without https', () => {
    // eslint-disable-next-line unicorn/prefer-https -- the address it turns away
    expect(() => feastPlannerOrigin('http://feast.example.com')).toThrow(
      "Feast Planner's address has to start with https://",
    )
  })

  it('zips the extension for the Chrome Web Store', () => {
    const folder = path.join(out, 'unpacked')
    buildExtension({ source, out: folder })
    const zip = path.join(out, 'extension.zip')

    zipFolder(folder, zip)

    const files = unzip(zip)
    expect(Object.keys(files)).toEqual([
      'background.js',
      'capture.js',
      'config.js',
      'feast-planner.js',
      'icons/icon-128.png',
      'icons/icon-16.png',
      'icons/icon-32.png',
      'icons/icon-48.png',
      'manifest.json',
      'popup.css',
      'popup.html',
      'popup.js',
      'quick-add.js',
    ])
    expect(files['manifest.json'].toString()).toBe(
      readFileSync(path.join(folder, 'manifest.json'), 'utf8'),
    )
    expect(files['icons/icon-128.png']).toEqual(
      readFileSync(path.join(folder, 'icons', 'icon-128.png')),
    )
  })
})
