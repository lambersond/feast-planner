import 'server-only'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { Agent } from 'node:https'
import { isIP, type LookupFunction } from 'node:net'
import { isPublicAddress } from '@/server/recipe-import/ip-guard'

// The address isn't logged, as it's where the person's browser is notified
const BLOCKED = 'A push endpoint resolved to a private network address.'

class BlockedAddressError extends Error {
  readonly code = 'EBLOCKED'
}

type LookupCallback = (
  error: NodeJS.ErrnoException | undefined,
  address: string | LookupAddress[],
  family?: number,
) => void

/**
 * A DNS lookup that refuses to connect when any address a push endpoint's
 * host resolves to is private, as the endpoint is whatever a browser, or
 * someone posing as one, gave. Checking as it connects, rather than when
 * it's saved, also covers a name that's pointed elsewhere since.
 */
export function publicOnlyLookup(resolve = dnsLookup): LookupFunction {
  const lookup = (
    hostname: string,
    options: { all?: boolean },
    callback: LookupCallback,
  ) => {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, '')
      if (
        addresses.length === 0 ||
        addresses.some(({ address }) => !isPublicAddress(address))
      ) {
        return callback(new BlockedAddressError(BLOCKED), '')
      }
      if (options.all) return callback(undefined, addresses)
      callback(undefined, addresses[0].address, addresses[0].family)
    })
  }
  return lookup as unknown as LookupFunction
}

/** How notifications are sent: only ever to push services on the internet. */
export const publicAgent = new Agent({ lookup: publicOnlyLookup() })

/**
 * Whether an endpoint can be sent to: one on a host name, which the agent
 * checks as it connects, or on a public address. An address written in the
 * endpoint is never looked up, so the agent can't check it.
 */
export function onPublicHost(endpoint: string) {
  let hostname: string
  try {
    hostname = new URL(endpoint).hostname
  } catch {
    return false
  }
  const host = hostname.replaceAll(/^\[|]$/g, '')
  return !isIP(host) || isPublicAddress(host)
}
