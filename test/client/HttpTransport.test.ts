import { describe, expect, it } from 'vitest';
import { ALLOWED_HTTP_METHODS, assertReadOnlyHttpMethod } from '../../src/client/HttpTransport';
import { TpReadOnlyViolationError } from '../../src/domain/errors';

describe('HttpTransport — Blindaje Read-Only (Whitelist GET)', () => {
  it('permite únicamente el método GET en la whitelist de runtime', () => {
    expect(Array.from(ALLOWED_HTTP_METHODS)).toEqual(['GET']);
    expect(assertReadOnlyHttpMethod('GET')).toBe('GET');
    expect(assertReadOnlyHttpMethod('get')).toBe('GET');
  });

  it('rechaza cualquier método de mutación (POST, PUT, PATCH, DELETE) con TpReadOnlyViolationError', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'post', '']) {
      expect(() => assertReadOnlyHttpMethod(method)).toThrow(TpReadOnlyViolationError);
    }
  });
});
