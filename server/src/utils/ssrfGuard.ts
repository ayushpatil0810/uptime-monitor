import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';
import { ApiError } from './ApiError';

function isPublicIpv4(address: string): boolean {
  const [first, second] = address.split('.').map(Number);

  return !(
    first === 0 ||
    first === 10 ||
    (first === 100 && second >= 64 && second <= 127) ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    first >= 224
  );
}

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    return isPublicIpv4(address);
  }

  if (family !== 6 || address.includes('%')) {
    return false;
  }

  // Apply IPv4 restrictions to mapped addresses and the well-known NAT64 prefix.
  const canonical = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const mapped = /^(?:::ffff:|64:ff9b::)([a-f\d]+):([a-f\d]+)$/.exec(canonical);
  if (mapped) {
    const high = Number.parseInt(mapped[1], 16);
    const low = Number.parseInt(mapped[2], 16);
    return isPublicIpv4([high >> 8, high & 255, low >> 8, low & 255].join('.'));
  }

  // Only unicast addresses in the global 2000::/3 range are eligible.
  return /^[23][a-f\d]{3}:/.test(canonical);
}

function parseHttpTarget(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ApiError(400, 'Invalid URL');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'URL must use http or https protocol');
  }

  return url;
}

export const UNRESOLVED_HOSTNAME_MESSAGE = 'URL hostname could not be resolved';
const UNRESOLVED_DNS_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA']);

function isUnresolvedDnsError(error: unknown): boolean {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  return typeof code === 'string' && UNRESOLVED_DNS_CODES.has(code);
}

export async function validateUrlForSsrf(
  rawUrl: string,
  { allowUnresolved = false }: { allowUnresolved?: boolean } = {}
): Promise<void> {
  const { hostname } = parseHttpTarget(rawUrl);
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');

  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    throw new ApiError(400, 'URL must resolve to a public IP address');
  }

  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await dns.lookup(hostname, { all: true })).map(({ address }) => address);
    } catch (error) {
      if (allowUnresolved && isUnresolvedDnsError(error)) {
        return;
      }
      throw new ApiError(400, UNRESOLVED_HOSTNAME_MESSAGE);
    }
  }

  if (addresses.length === 0) {
    if (allowUnresolved) {
      return;
    }
    throw new ApiError(400, 'URL must resolve to a public IP address');
  }

  if (addresses.some((address) => !isPublicAddress(address))) {
    throw new ApiError(400, 'URL must resolve to a public IP address');
  }
}
