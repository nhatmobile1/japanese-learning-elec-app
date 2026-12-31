/** Tells whether the other end of a connection is this machine. Unlike a header, the sender cannot write it. */
import net from 'node:net';
import os from 'node:os';

/** Every address of this machine's network interfaces. */
export function ownAddresses(): string[] {
  return Object.values(os.networkInterfaces()).flatMap((list) => (list ?? []).map((i) => i.address));
}

/** An IPv4 address written inside an IPv6 one becomes the IPv4 one, and the interface name after `%` goes. */
const normalized = (address: string) => address.toLowerCase().replace(/^::ffff:/, '').replace(/%.*$/, '');

export function isThisMachine(address: string | undefined, own: readonly string[] = ownAddresses()): boolean {
  if (!address) return false;
  const peer = normalized(address);
  if (peer === '::1' || (net.isIPv4(peer) && peer.startsWith('127.'))) return true;
  return own.some((a) => normalized(a) === peer);
}
