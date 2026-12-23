import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allowedValue, usualSettings } from '../content/index.ts';
import { clientMessage, CORE_VERSION } from '../protocol/index.ts';

describe('protocol', () => {
  it('carries the version of the package', () => {
    expect(CORE_VERSION).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version);
  });

  it('refuses what no client of ours would send', () => {
    const refused = [
      null,
      { t: 'nope' },
      { t: 'in', seq: 1, mx: 2, my: 0 },
      { t: 'in', seq: 1, mx: NaN, my: 0 },
      { t: 'in', seq: 1, mx: 0, my: 0, press: 'win' },
      { t: 'ready', on: true, admin: true },
      { t: 'hello', protocol: 1, core: 'x', name: 'a', room: 'abc' },
    ];
    for (const message of refused) expect(clientMessage.safeParse(message).success, JSON.stringify(message)).toBe(false);
    expect(clientMessage.safeParse({ t: 'in', seq: 1, mx: 0, my: -1, press: 'jump' }).success).toBe(true);
  });

  it('keeps room settings within their range', () => {
    expect(usualSettings()).toEqual({ mode: 'classic', house: 'demo_house', furniture: 30, minutes: '0', numbers: 'published' });
    expect([allowedValue('mode', 'babies'), allowedValue('mode', 'nope'), allowedValue('mode', 3), allowedValue('furniture', '30')]).toEqual([
      'babies',
      null,
      null,
      null,
    ]);
    expect([
      allowedValue('furniture', 999),
      allowedValue('furniture', -5),
      allowedValue('furniture', 21.2),
      allowedValue('nope', 1),
      allowedValue('furniture', NaN),
    ]).toEqual([40, 10, 22, null, null]);
  });
});
