import { describe, expect, test } from 'vitest';
import { isThisMachine, ownAddresses } from './peer.js';

describe('isThisMachine', () => {
  const own = ['192.168.1.5', 'fe80::1'];

  test.each([
    '127.0.0.1', '127.5.5.5', '::1', '::ffff:127.0.0.1', '192.168.1.5', '::ffff:192.168.1.5', 'fe80::1%en0', 'FE80::1',
  ])('accepts %s', (address) => {
    expect(isThisMachine(address, own)).toBe(true);
  });

  test.each([
    '192.168.1.20', '128.0.0.1', '::ffff:192.168.1.20', 'fe80::2%en0', undefined, '',
  ])('refuses %s', (address) => {
    expect(isThisMachine(address, own)).toBe(false);
  });

  test('normalises the own addresses the same way', () => {
    expect(isThisMachine('fe80::1', ['FE80::1%en0'])).toBe(true);
    expect(isThisMachine('192.168.1.5', ['::ffff:192.168.1.5'])).toBe(true);
  });
});

test('ownAddresses lists the loopback address', () => {
  expect(ownAddresses()).toContain('127.0.0.1');
});
