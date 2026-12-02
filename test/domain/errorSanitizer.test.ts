import { describe, expect, it } from 'vitest';
import {
  REDACTED_PLACEHOLDER,
  redactSensitiveData,
  sanitizeErrorMessage
} from '../../src/domain/errorSanitizer';

describe('errorSanitizer', () => {
  it('redacta access_token en URLs y el secreto literal', () => {
    const secret = 'MTIzNDU2Nzg5MDo6YWJjZGVmZ2hpamtsbW5vcA==';
    const raw = `Request failed for https://ptxit.tpondemand.com/api/v1/Users/loggeduser?format=json&access_token=${encodeURIComponent(secret)} (raw: ${secret})`;

    const sanitized = redactSensitiveData(raw, [secret]);

    expect(sanitized).not.toContain(secret);
    expect(sanitized).not.toContain(encodeURIComponent(secret));
    expect(sanitized).toContain(`access_token=${REDACTED_PLACEHOLDER}`);
  });

  it('redacta cabeceras Authorization y tokens Bearer/Basic', () => {
    const raw = 'Error HTTP 401: Authorization: Bearer superSecretToken123456';
    const sanitized = redactSensitiveData(raw);

    expect(sanitized).not.toContain('superSecretToken123456');
    expect(sanitized).toContain(REDACTED_PLACEHOLDER);
  });

  it('sanitiza instancias Error y valores no-Error sin filtrar secretos', () => {
    const secret = 'mi-token-ultrasecreto-999';
    const err = new Error(
      `FetchError: https://ptxit.tpondemand.com/api/v1/Tasks?access_token=${secret}`
    );

    const message = sanitizeErrorMessage(err, [secret]);

    expect(message).not.toContain(secret);
    expect(message).toContain(`access_token=${REDACTED_PLACEHOLDER}`);
    expect(sanitizeErrorMessage(null)).toContain('Targetprocess');
  });
});
