import { describe, expect, it } from 'vitest';
import { buildExplorerWebviewHtml } from '../../src/views/webviewHtmlBuilder';

describe('buildExplorerWebviewHtml', () => {
  it('incluye CSP estricta con nonce, tabs principales, buscador/colapsar de árbol y filtros en 3 filas', () => {
    const html = buildExplorerWebviewHtml({
      cspSource: 'vscode-webview://test-origin',
      nonce: 'abc123nonce'
    });

    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-abc123nonce'");
    expect(html).toContain("style-src vscode-webview://test-origin 'nonce-abc123nonce'");
    expect(html).not.toContain('Solo lectura (GET)');
    expect(html).toContain('Árbol completo');
    expect(html).toContain('Vistas y etapas');
    expect(html).toContain('Colapsar todo');
    expect(html).toContain('Proyecto');
    expect(html).toContain('Equipo / Área');
    expect(html).toContain('Usuario');
    expect(html).toContain('Mis actividades');
    expect(html).toContain('Buscador general');
    expect(html).toContain('Limpiar filtros');
    expect(html).not.toContain('access_token');
  });
});
