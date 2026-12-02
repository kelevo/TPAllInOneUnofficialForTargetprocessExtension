import { TpValidationError } from './errors';

/**
 * Valida y normaliza la URL base de una instancia de Targetprocess.
 * Exige estrictamente el protocolo HTTPS, rechaza credenciales embebidas,
 * query strings y fragmentos, y elimina barras finales redundantes.
 */
export function validateHttpsInstanceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new TpValidationError('La URL de la instancia de Targetprocess es obligatoria.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new TpValidationError(
      'El formato de la URL no es válido. Ejemplo esperado: https://ptxit.tpondemand.com'
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new TpValidationError(
      'Solo se permiten conexiones seguras con protocolo HTTPS (por ejemplo, https://ptxit.tpondemand.com).'
    );
  }

  if (!parsed.hostname) {
    throw new TpValidationError('La URL debe incluir un nombre de host válido.');
  }

  if (parsed.username || parsed.password) {
    throw new TpValidationError('La URL de la instancia no debe contener credenciales embebidas.');
  }

  if (parsed.search || parsed.hash) {
    throw new TpValidationError(
      'La URL base de la instancia no debe incluir parámetros de consulta ni fragmentos.'
    );
  }

  const normalizedPathname = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPathname}`;
}

/**
 * Valida que el API_KEY (Access Token) no esté vacío ni contenga solo espacios.
 */
export function validateApiKey(rawApiKey: string): string {
  const trimmed = rawApiKey.trim();
  if (!trimmed) {
    throw new TpValidationError('El API Key (Access Token) no puede estar vacío.');
  }
  return trimmed;
}
