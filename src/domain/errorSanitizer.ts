export const REDACTED_PLACEHOLDER = '[REDACTED]';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Redacta tokens literales, parámetros sensibles en URLs (como `access_token`)
 * y cabeceras de autenticación (`Authorization`, `Bearer`, `Basic`).
 */
export function redactSensitiveData(
  input: string,
  knownSecrets: readonly (string | undefined)[] = []
): string {
  if (!input) {
    return input;
  }

  let sanitized = input;

  for (const secret of knownSecrets) {
    const trimmed = secret?.trim();
    if (!trimmed) {
      continue;
    }
    const candidates = new Set<string>([trimmed, encodeURIComponent(trimmed)]);
    for (const candidate of candidates) {
      if (candidate.length > 0) {
        sanitized = sanitized.replace(new RegExp(escapeRegExp(candidate), 'g'), REDACTED_PLACEHOLDER);
      }
    }
  }

  // Redactar query params sensibles (access_token, token, api_key, apikey)
  sanitized = sanitized.replace(
    /([?&;,\s])(access_token|token|api_key|apikey)=([^&\s"'`<>]+)/gi,
    `$1$2=${REDACTED_PLACEHOLDER}`
  );
  sanitized = sanitized.replace(
    /^(access_token|token|api_key|apikey)=([^&\s"'`<>]+)/gim,
    `$1=${REDACTED_PLACEHOLDER}`
  );

  // Redactar cabeceras Authorization y cookies sensibles
  sanitized = sanitized.replace(
    /(authorization\s*[:=]\s*)(?:["']?)(?:bearer|basic)?\s*[^\r\n"',}]+/gi,
    `$1${REDACTED_PLACEHOLDER}`
  );
  sanitized = sanitized.replace(
    /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi,
    `$1 ${REDACTED_PLACEHOLDER}`
  );

  return sanitized;
}

/**
 * Extrae y sanitiza el mensaje de cualquier error o excepción antes de mostrarlo
 * al usuario o escribirlo en canales de diagnóstico.
 */
export function sanitizeErrorMessage(
  error: unknown,
  knownSecrets: readonly (string | undefined)[] = []
): string {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Ocurrió un error inesperado al comunicarse con Targetprocess.';

  const sanitized = redactSensitiveData(rawMessage, knownSecrets).trim();
  return sanitized || 'Ocurrió un error inesperado al comunicarse con Targetprocess.';
}
