import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { authErrorMessage, needsSecondFactor } from './api';

describe('two-step sign-in', () => {
  it('asks for the code only when the password step says so', () => {
    expect(needsSecondFactor({ twoFactorRedirect: true, twoFactorMethods: ['totp'] })).toBe(true);
    expect(needsSecondFactor({ redirect: false, token: 'x' })).toBe(false);
    expect(needsSecondFactor(undefined)).toBe(false);
  });

  it('explains a wrong or expired code in Portuguese', () => {
    expect(authErrorMessage(new ApiError(401, 'INVALID_CODE', 'Invalid code'))).toMatch(/^Código/);
    expect(authErrorMessage(new ApiError(401, 'INVALID_TWO_FACTOR_COOKIE', 'x'))).toMatch(
      /Entre de novo/,
    );
  });
});
