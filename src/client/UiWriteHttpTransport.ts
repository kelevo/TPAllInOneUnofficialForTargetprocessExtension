import { TpReadOnlyViolationError } from '../domain/errors';
import { HttpResponse } from './HttpTransport';

export interface HttpPostOptions {
  readonly timeoutMs?: number;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Whitelist explícita del transporte de escritura manual en UI:
 * permite ÚNICAMENTE `POST` (prohibiendo `PUT`, `PATCH`, `DELETE` y `GET`).
 * Jamás debe inyectarse en el MCP Server ni en las Skills `/tp-*`.
 */
export const ALLOWED_UI_WRITE_METHODS: ReadonlySet<string> = new Set(['POST']);

export function assertUiManualPostMethod(method: string): 'POST' {
  const normalized = String(method ?? '').trim().toUpperCase();
  if (!ALLOWED_UI_WRITE_METHODS.has(normalized)) {
    throw new TpReadOnlyViolationError(normalized || '(vacío)');
  }
  return 'POST';
}

export interface UiWriteHttpTransport {
  postJson(url: string, body: unknown, options?: HttpPostOptions): Promise<HttpResponse>;
}

const DEFAULT_TIMEOUT_MS = 15_000;

export class FetchUiWriteHttpTransport implements UiWriteHttpTransport {
  public async postJson(
    url: string,
    body: unknown,
    options: HttpPostOptions = {}
  ): Promise<HttpResponse> {
    const method = assertUiManualPostMethod('POST');
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(options.headers ?? {})
        },
        body: JSON.stringify(body),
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
}
