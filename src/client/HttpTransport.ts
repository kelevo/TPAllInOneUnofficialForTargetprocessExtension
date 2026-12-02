import { TpReadOnlyViolationError } from '../domain/errors';

export interface HttpResponse {
  readonly status: number;
  readonly statusText: string;
  readonly bodyText: string;
}

export interface HttpBinaryResponse {
  readonly status: number;
  readonly statusText: string;
  readonly contentType: string;
  readonly data: Uint8Array;
}

export interface HttpGetOptions {
  readonly timeoutMs?: number;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Whitelist explícita de métodos HTTP permitidos en tiempo de ejecución.
 * Cualquier método distinto de `GET` es bloqueado por diseño (Read-Only Strict).
 */
export const ALLOWED_HTTP_METHODS: ReadonlySet<string> = new Set(['GET']);

/**
 * Valida en tiempo de ejecución que el método HTTP pertenezca a la whitelist (`GET`).
 * Lanza `TpReadOnlyViolationError` si se intenta cualquier mutación (`POST`, `PUT`, `PATCH`, `DELETE`, etc.).
 */
export function assertReadOnlyHttpMethod(method: string): 'GET' {
  const normalized = String(method ?? '').trim().toUpperCase();
  if (!ALLOWED_HTTP_METHODS.has(normalized)) {
    throw new TpReadOnlyViolationError(normalized || '(vacío)');
  }
  return 'GET';
}

/**
 * Interfaz de transporte HTTP estrictamente de solo lectura (`GET`).
 * Desacoplada de `vscode` para permitir pruebas unitarias deterministas.
 */
export interface HttpTransport {
  get(url: string, options?: HttpGetOptions): Promise<HttpResponse>;
  getBinary?(url: string, options?: HttpGetOptions): Promise<HttpBinaryResponse>;
}

const DEFAULT_TIMEOUT_MS = 35_000;

export class FetchHttpTransport implements HttpTransport {
  public async get(url: string, options: HttpGetOptions = {}): Promise<HttpResponse> {
    const method = assertReadOnlyHttpMethod('GET');
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: 'application/json',
          ...(options.headers ?? {})
        },
        signal: controller.signal
      });

      const bodyText = await response.text();
      return {
        status: response.status,
        statusText: response.statusText,
        bodyText
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async getBinary(url: string, options: HttpGetOptions = {}): Promise<HttpBinaryResponse> {
    const method = assertReadOnlyHttpMethod('GET');
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/gif,*/*;q=0.1',
          ...(options.headers ?? {})
        },
        signal: controller.signal
      });

      const buffer = await response.arrayBuffer();
      return {
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get('content-type') ?? '',
        data: new Uint8Array(buffer)
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
