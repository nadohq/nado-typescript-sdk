import { describe, expect, it } from '@jest/globals';
import BigNumber from 'bignumber.js';
import { toBigNumber } from './bigNumber';
import { roundToIncrement } from './roundToIncrement';

describe('roundToIncrement', () => {
  it('rounds BigNumber values to the nearest increment by default', () => {
    expect(
      roundToIncrement(toBigNumber('10.07'), toBigNumber('0.05')).toFixed(),
    ).toBe('10.05');
    expect(
      roundToIncrement(toBigNumber('10.08'), toBigNumber('0.05')).toFixed(),
    ).toBe('10.1');
  });

  it('respects explicit rounding modes', () => {
    expect(
      roundToIncrement(
        toBigNumber('10.09'),
        toBigNumber('0.05'),
        BigNumber.ROUND_DOWN,
      ).toFixed(),
    ).toBe('10.05');
    expect(
      roundToIncrement(
        toBigNumber('10.01'),
        toBigNumber('0.05'),
        BigNumber.ROUND_UP,
      ).toFixed(),
    ).toBe('10.05');
  });

  it('preserves number inputs as numbers', () => {
    const result: number = roundToIncrement(10.07, 0.05);
    expect(result).toBe(10.05);
  });

  it('returns the original value when increment is undefined or zero', () => {
    const val = toBigNumber('10.123');
    expect(roundToIncrement(val, undefined)).toBe(val);
    expect(roundToIncrement(val, 0)).toBe(val);
    expect(roundToIncrement(val, toBigNumber(0))).toBe(val);
    expect(roundToIncrement(10.123, undefined)).toBe(10.123);
  });
});
