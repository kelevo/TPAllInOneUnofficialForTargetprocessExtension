import { describe, expect, it } from 'vitest';
import { TpValidationError } from '../../src/domain/errors';
import { validateApiKey, validateHttpsInstanceUrl } from '../../src/domain/urlValidator';

describe('validateHttpsInstanceUrl', () => {
  it('acepta una URL HTTPS válida y normaliza barras finales', () => {
    expect(validateHttpsInstanceUrl('https://ptxit.tpondemand.com')).toBe(
      'https://ptxit.tpondemand.com'
    );
    expect(validateHttpsInstanceUrl('  https://ptxit.tpondemand.com///  ')).toBe(
      'https://ptxit.tpondemand.com'
    );
    expect(validateHttpsInstanceUrl('https://ptxit.tpondemand.com/subpath/')).toBe(
      'https://ptxit.tpondemand.com/subpath'
    );
  });

  it('rechaza protocolo HTTP inseguro', () => {
    expect(() => validateHttpsInstanceUrl('http://ptxit.tpondemand.com')).toThrow(TpValidationError);
    expect(() => validateHttpsInstanceUrl('http://ptxit.tpondemand.com')).toThrow(/HTTPS/i);
  });

  it('rechaza esquemas no permitidos o URLs malformadas', () => {
    expect(() => validateHttpsInstanceUrl('')).toThrow(TpValidationError);
    expect(() => validateHttpsInstanceUrl('   ')).toThrow(TpValidationError);
    expect(() => validateHttpsInstanceUrl('ptxit.tpondemand.com')).toThrow(TpValidationError);
    expect(() => validateHttpsInstanceUrl('ftp://ptxit.tpondemand.com')).toThrow(TpValidationError);
  });

  it('rechaza URLs con credenciales embebidas, query string o fragmentos', () => {
    expect(() => validateHttpsInstanceUrl('https://user:pass@ptxit.tpondemand.com')).toThrow(
      TpValidationError
    );
    expect(() =>
      validateHttpsInstanceUrl('https://ptxit.tpondemand.com?access_token=secret')
    ).toThrow(TpValidationError);
    expect(() => validateHttpsInstanceUrl('https://ptxit.tpondemand.com#section')).toThrow(
      TpValidationError
    );
  });
});

describe('validateApiKey', () => {
  it('acepta tokens no vacíos y elimina espacios externos', () => {
    expect(validateApiKey('  tp-token-123  ')).toBe('tp-token-123');
  });

  it('rechaza tokens vacíos o solo espacios', () => {
    expect(() => validateApiKey('')).toThrow(TpValidationError);
    expect(() => validateApiKey('    ')).toThrow(TpValidationError);
  });
});
