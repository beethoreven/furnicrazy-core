import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allowedValue, ANY, usualSettings } from '../content/index.ts';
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
    expect(usualSettings()).toEqual({ babies: 'off', pets: 'off', repairs: 'off', house: ANY, decoys: 'usual', seconds: '120', numbers: 'published' });
    expect(allowedValue('babies', 'on')).toBe('on');
    for (const [id, value] of [
      ['babies', 'nope'],
      ['pets', 3],
      ['decoys', '30'],
      ['house', 'demo_house'],
      ['nope', 'usual'],
    ] as const)
      expect(allowedValue(id, value), `${id} ${value}`).toBeNull();
  });
});
