import { describe, expect, it, vi } from 'vitest';
import { HttpResponse, HttpTransport } from '../../src/client/HttpTransport';
import { TpViewsCatalogAdapter } from '../../src/client/TpViewsCatalogAdapter';
import { TpAuthError } from '../../src/domain/errors';

describe('TpViewsCatalogAdapter', () => {
  it('usa /api/views/v1/menu cuando responde con carpetas, vistas y favoritos remotos', async () => {
    const logs: string[] = [];
    const secret = 'secret-views-token-001';
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/views/v1/menu')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              items: [
                {
                  name: 'Fiscal / Admon',
                  items: [
                    {
                      id: '101',
                      name: 'Story Board x Usuario Fisc/Admon',
                      isFavorite: true
                    },
                    {
                      id: '102',
                      name: 'Seguimiento BUGs por Desarrollador',
                      isFavorite: false
                    }
                  ]
                }
              ]
            })
          };
        }
        return { status: 404, statusText: 'Not Found', bodyText: '' };
      })
    };

    const adapter = new TpViewsCatalogAdapter(transport, {
      logger: { info: (m) => logs.push(m), error: (m) => logs.push(m) }
    });

    const result = await adapter.getViewsCatalog('https://ptxit.tpondemand.com', secret);

    expect(result.source).toBe('views-api');
    expect(result.fallbackNotice).toBeUndefined();
    expect(result.views).toHaveLength(2);
    expect(result.views[0].folder).toBe('Fiscal / Admon');
    expect(result.views[0].isFavorite).toBe(true);
    expect(result.views[1].entityTypes).toEqual(['Bug']);
    expect(logs.join('\n')).not.toContain(secret);
    expect(logs.join('\n')).not.toContain('access_token');
  });

  it('hace fallback ordenado a /api/v1/Views cuando /api/views/v1/* devuelve 404', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/v1/Views')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [{ Id: 55, Name: 'Seguimiento BUGs', ResourceType: 'Bug' }]
            })
          };
        }
        return { status: 404, statusText: 'Not Found', bodyText: '' };
      })
    };

    const adapter = new TpViewsCatalogAdapter(transport);
    const result = await adapter.getViewsCatalog(
      'https://ptxit.tpondemand.com',
      'valid-token',
      new Set(['v1-views:55'])
    );

    expect(result.source).toBe('v1-views');
    expect(result.views).toHaveLength(1);
    expect(result.views[0].isFavorite).toBe(true);
  });

  it('activa vistas predefinidas de solo lectura cuando ningún endpoint remoto responde', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async () => ({ status: 404, statusText: 'Not Found', bodyText: '' }))
    };

    const adapter = new TpViewsCatalogAdapter(transport);
    const result = await adapter.getViewsCatalog('https://ptxit.tpondemand.com', 'valid-token');

    expect(result.source).toBe('fallback-virtual');
    expect(result.fallbackNotice).toContain('solo lectura');
    expect(result.views.length).toBeGreaterThanOrEqual(4);
    expect(result.views[0].id).toBe('virtual:my-activities');
  });

  it('propaga TpAuthError inmediatamente en HTTP 401 sin enmascararlo con fallback', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async () => ({ status: 401, statusText: 'Unauthorized', bodyText: '' }))
    };

    const adapter = new TpViewsCatalogAdapter(transport);

    await expect(
      adapter.getViewsCatalog('https://ptxit.tpondemand.com', 'expired-token')
    ).rejects.toThrow(TpAuthError);
  });
});
