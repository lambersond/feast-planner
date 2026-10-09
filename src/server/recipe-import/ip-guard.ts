import { BlockList, isIP } from 'node:net'

// Addresses a server-side fetch must never reach: loopback, private and
// link-local networks (including cloud metadata at 169.254.169.254),
// carrier-grade NAT, multicast and reserved ranges.
const blocked = new BlockList()

for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv4')
}

for (const [network, prefix] of [
  ['::', 96],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv6')
}

// Kept apart from `blocked`: BlockList also checks IPv4 input against IPv6
// rules in mapped form, so this range there would block every IPv4 address.
const ipv4Mapped = new BlockList()
ipv4Mapped.addSubnet('::ffff:0:0', 96, 'ipv6')

/** `::ffff:127.0.0.1` and `::ffff:7f00:1` both reach 127.0.0.1. */
function mappedIPv4(address: string): string | undefined {
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1]
  if (dotted) return dotted

  const hex = /^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/i.exec(address)
  if (!hex) return undefined
  const high = Number.parseInt(hex[1], 16)
  const low = Number.parseInt(hex[2], 16)
  return [high >> 8, high & 255, low >> 8, low & 255].join('.')
}

/** True only for addresses on the public internet. */
export function isPublicAddress(address: string): boolean {
  const ip = address.replaceAll(/^\[|]$/g, '')
  const family = isIP(ip)

  if (family === 4) return !blocked.check(ip, 'ipv4')
  if (family === 6) {
    const ipv4 = mappedIPv4(ip)
    if (ipv4) return isPublicAddress(ipv4)
    // An IPv4-mapped form we couldn't read: refuse rather than guess
    if (ipv4Mapped.check(ip, 'ipv6')) return false
    return !blocked.check(ip, 'ipv6')
  }
  return false
}
