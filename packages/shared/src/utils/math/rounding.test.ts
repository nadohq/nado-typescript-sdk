import { describe, expect, it } from '@jest/globals';
import BigNumber from 'bignumber.js';
import { toBigNumber } from './bigNumber';
import { roundToDecimalPlaces, roundToPrecision } from './rounding';

describe('roundToDecimalPlaces', () => {
  it('rounds numbers and BigNumbers while preserving input type', () => {
    expect(roundToDecimalPlaces(1.23456)).toBe(1.2346);
    expect(roundToDecimalPlaces(1.23456, 2)).toBe(1.23);
    expect(roundToDecimalPlaces(1.23556, 2)).toBe(1.24);
    expect(roundToDecimalPlaces(1.23556, 2, BigNumber.ROUND_DOWN)).toBe(1.23);
    expect(roundToDecimalPlaces(toBigNumber('1.23456'), 2)).toEqual(
      toBigNumber('1.23'),
    );
    expect(roundToDecimalPlaces(toBigNumber('1.2'))).toEqual(
      toBigNumber('1.2'),
    );
  });
});

describe('roundToPrecision', () => {
  it('rounds numbers and BigNumbers to significant digits', () => {
    expect(roundToPrecision(1.23456789)).toBe(1.2345679);
    expect(roundToPrecision(1.23456789, 4)).toBe(1.235);
    expect(roundToPrecision(1.23456789, 4, BigNumber.ROUND_DOWN)).toBe(1.234);
    expect(roundToPrecision(toBigNumber('1.23456789'), 4)).toEqual(
      toBigNumber('1.235'),
    );
  });
});
