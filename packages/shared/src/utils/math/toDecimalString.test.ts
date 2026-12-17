import { describe, expect, it } from '@jest/globals';
import { toBigNumber } from './bigNumber';
import { toDecimalString } from './toDecimalString';

describe('toDecimalString', () => {
  it('keeps fractional digits', () => {
    expect(toDecimalString('42982.5')).toBe('42982.5');
    expect(toDecimalString(toBigNumber('0.000001234'))).toBe('0.000001234');
    expect(toDecimalString(100000n)).toBe('100000');
  });

  it('never uses exponent notation', () => {
    expect(toDecimalString(0.0000005)).toBe('0.0000005');
    expect(toDecimalString(toBigNumber('5e-8'))).toBe('0.00000005');
    expect(toDecimalString(toBigNumber('1e21'))).toBe('1000000000000000000000');
  });
});
