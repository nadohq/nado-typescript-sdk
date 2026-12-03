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

  it('rounds without intermediate decimal rounding', () => {
    // 1e21 - 1 must round down to 0, not up to a full increment
    expect(
      roundToIncrement(
        toBigNumber('999999999999999999999'),
        toBigNumber('1e21'),
        BigNumber.ROUND_DOWN,
      ).toFixed(),
    ).toBe('0');
    expect(
      roundToIncrement(toBigNumber('1e-21'), toBigNumber('1e-20')).toFixed(),
    ).toBe('0');
    expect(
      roundToIncrement(toBigNumber('19.999999999999999999999'), 10).toFixed(),
    ).toBe('20');
  });

  it('respects rounding modes for negative values', () => {
    expect(roundToIncrement(toBigNumber('-12'), 5).toFixed()).toBe('-10');
    expect(
      roundToIncrement(toBigNumber('-12'), 5, BigNumber.ROUND_DOWN).toFixed(),
    ).toBe('-10');
    expect(
      roundToIncrement(toBigNumber('-12'), 5, BigNumber.ROUND_UP).toFixed(),
    ).toBe('-15');
    expect(
      roundToIncrement(toBigNumber('-12'), 5, BigNumber.ROUND_CEIL).toFixed(),
    ).toBe('-10');
    expect(
      roundToIncrement(toBigNumber('-12'), 5, BigNumber.ROUND_FLOOR).toFixed(),
    ).toBe('-15');
  });

  it('leaves exact multiples untouched for directional modes', () => {
    expect(
      roundToIncrement(toBigNumber('-12'), 4, BigNumber.ROUND_UP).toFixed(),
    ).toBe('-12');
    expect(
      roundToIncrement(toBigNumber('12'), 4, BigNumber.ROUND_CEIL).toFixed(),
    ).toBe('12');
    expect(
      roundToIncrement(toBigNumber('-12'), 4, BigNumber.ROUND_FLOOR).toFixed(),
    ).toBe('-12');
  });

  it('rounds exact halves per mode', () => {
    expect(
      roundToIncrement(
        toBigNumber('2.5'),
        1,
        BigNumber.ROUND_HALF_DOWN,
      ).toFixed(),
    ).toBe('2');
    expect(
      roundToIncrement(
        toBigNumber('3.5'),
        1,
        BigNumber.ROUND_HALF_DOWN,
      ).toFixed(),
    ).toBe('3');
    expect(
      roundToIncrement(
        toBigNumber('-3.5'),
        1,
        BigNumber.ROUND_HALF_DOWN,
      ).toFixed(),
    ).toBe('-3');
    expect(
      roundToIncrement(
        toBigNumber('2.5'),
        1,
        BigNumber.ROUND_HALF_EVEN,
      ).toFixed(),
    ).toBe('2');
    expect(
      roundToIncrement(
        toBigNumber('3.5'),
        1,
        BigNumber.ROUND_HALF_EVEN,
      ).toFixed(),
    ).toBe('4');
    expect(
      roundToIncrement(
        toBigNumber('2.5'),
        1,
        BigNumber.ROUND_HALF_UP,
      ).toFixed(),
    ).toBe('3');
    expect(
      roundToIncrement(
        toBigNumber('-2.5'),
        1,
        BigNumber.ROUND_HALF_UP,
      ).toFixed(),
    ).toBe('-3');
    expect(
      roundToIncrement(
        toBigNumber('2.5'),
        1,
        BigNumber.ROUND_HALF_CEIL,
      ).toFixed(),
    ).toBe('3');
    expect(
      roundToIncrement(
        toBigNumber('-2.5'),
        1,
        BigNumber.ROUND_HALF_CEIL,
      ).toFixed(),
    ).toBe('-2');
    expect(
      roundToIncrement(
        toBigNumber('2.4'),
        1,
        BigNumber.ROUND_HALF_CEIL,
      ).toFixed(),
    ).toBe('2');
    expect(
      roundToIncrement(
        toBigNumber('-2.6'),
        1,
        BigNumber.ROUND_HALF_CEIL,
      ).toFixed(),
    ).toBe('-3');
    expect(
      roundToIncrement(
        toBigNumber('-10.025'),
        toBigNumber('0.05'),
        BigNumber.ROUND_HALF_CEIL,
      ).toFixed(),
    ).toBe('-10');
    expect(
      roundToIncrement(
        toBigNumber('2.5'),
        1,
        BigNumber.ROUND_HALF_FLOOR,
      ).toFixed(),
    ).toBe('2');
    expect(
      roundToIncrement(
        toBigNumber('-2.5'),
        1,
        BigNumber.ROUND_HALF_FLOOR,
      ).toFixed(),
    ).toBe('-3');
    expect(
      roundToIncrement(
        toBigNumber('2.6'),
        1,
        BigNumber.ROUND_HALF_FLOOR,
      ).toFixed(),
    ).toBe('3');
    expect(
      roundToIncrement(
        toBigNumber('-2.4'),
        1,
        BigNumber.ROUND_HALF_FLOOR,
      ).toFixed(),
    ).toBe('-2');
    expect(
      roundToIncrement(
        toBigNumber('10.025'),
        toBigNumber('0.05'),
        BigNumber.ROUND_HALF_FLOOR,
      ).toFixed(),
    ).toBe('10');
  });

  it('defaults to ROUND_HALF_UP independent of global BigNumber config', () => {
    const prevMode = BigNumber.config().ROUNDING_MODE;
    try {
      BigNumber.config({ ROUNDING_MODE: BigNumber.ROUND_DOWN });
      expect(roundToIncrement(toBigNumber('2.5'), 1).toFixed()).toBe('3');
      expect(roundToIncrement(toBigNumber('-2.5'), 1).toFixed()).toBe('-3');
      BigNumber.config({ ROUNDING_MODE: BigNumber.ROUND_HALF_FLOOR });
      expect(roundToIncrement(toBigNumber('2.5'), 1).toFixed()).toBe('3');
    } finally {
      BigNumber.config({ ROUNDING_MODE: prevMode });
    }
  });

  it('preserves number inputs as widened numbers (not literal types)', () => {
    const result = roundToIncrement(10.07, 0.05);
    // Assigning another number verifies the inferred type is `number`, not literal `10.07`
    let widened = result;
    widened = 10.05;
    expect(result).toBe(widened);
  });

  it('returns the original value when increment is undefined or zero', () => {
    const val = toBigNumber('10.123');
    expect(roundToIncrement(val, undefined)).toBe(val);
    expect(roundToIncrement(val, 0)).toBe(val);
    expect(roundToIncrement(val, toBigNumber(0))).toBe(val);
    expect(roundToIncrement(10.123, undefined)).toBe(10.123);
  });
});
