import { describe, expect, it } from 'vitest';
import { buildWelcomeWebviewHtml } from '../../src/views/welcomeHtmlBuilder';

describe('buildWelcomeWebviewHtml', () => {
  it('incluye CSP estricta, tour navegable completo, las 5 skills /tp-*, créditos a Patrick J. Hernandez y script sintácticamente válido', () => {
    const html = buildWelcomeWebviewHtml({
      cspSource: 'vscode-webview://welcome-test',
      nonce: 'nonce-welcome-01',
      version: '0.1.0'
    });

    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-nonce-welcome-01'");
    expect(html).toContain('TP All in one - Unofficial for Targetprocess extension');
    expect(html).toContain('v0.1.0');
    expect(html).toContain('Exploración de Árbol, Asignaciones, Notificaciones y Dashboard');
    expect(html).toContain('Hoja de Tiempos Semanal + Modal Add Time + Campos Personalizados y Estado');
    expect(html).toContain('Comentarios Cronológicos y Generación Automática con IA (✨ Generate)');
    expect(html).toContain('Servidor MCP Read-Only (100% GET) e Instalador Multi-IDE');
    expect(html).toContain('/tp-analiza #142121');
    expect(html).toContain('/tp-spec #142121');
    expect(html).toContain('/tp-audita #142125');
    expect(html).toContain('/tp-drift #142121');
    expect(html).toContain('/tp-resumen');
    expect(html).toContain('Créditos: Patrick J. Hernandez');
    expect(html).not.toContain('credits-card');
    expect(html).not.toContain('access_token');
    expect(html).not.toMatch(/\sstyle\s*=/i);

    const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    expect(() => new Function(scriptMatch![1])).not.toThrow();
  });
});
