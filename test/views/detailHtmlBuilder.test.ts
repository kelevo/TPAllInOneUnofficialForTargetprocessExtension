import { describe, expect, it } from 'vitest';
import { buildDetailWebviewHtml } from '../../src/views/detailHtmlBuilder';

describe('buildDetailWebviewHtml', () => {
  it('incluye CSP estricta con nonce y estructura de metadatos de Tab_asignaciones_detalle', () => {
    const html = buildDetailWebviewHtml({
      cspSource: 'vscode-webview://detail-test',
      nonce: 'nonce-detail-99'
    });

    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-nonce-detail-99'");
    expect(html).toContain('Etapa:');
    expect(html).toContain('Proyecto:');
    expect(html).toContain('Equipo / Área:');
    expect(html).toContain('Entidad padre:');
    expect(html).toContain('Asignados:');
    expect(html).toContain('Progreso / Horas:');
    expect(html).toContain('Creado:');
    expect(html).toContain('Modificado:');
    expect(html).toContain('Abrir en Targetprocess');
    expect(html).toContain('OPEN_IN_NEW_SVG');
    expect(html).toContain('Sin descripción registrada');
    expect(html).toContain('Tasks relacionadas');
    expect(html).toContain('Comentarios');
    expect(html).toContain('Oldest first');
    expect(html).toContain('Newest first');
    expect(html).toContain('+ Add comment');
    expect(html).toContain('Creator');
    expect(html).toContain('Assigned people');
    expect(html).toContain('Custom fields');
    expect(html).toContain('cf-gen-btn');
    expect(html).toContain('generateCustomFieldText');
    expect(html).toContain('entityStateSelect');
    expect(html).toContain('generateCommentBtn');
    expect(html).toContain('Generar con IA');
    expect(html).not.toContain('✨ Generate');
    expect(html).toContain('toggleQuickTimeBtn');
    expect(html).toContain('Agregar horas');
    expect(html).toContain('Top 3 tareas con más horas');
    expect(html).toContain('3 tareas trabajadas recientemente');
    expect(html).toContain('openTask');
    expect(html).toContain('--vscode-activityBarBadge-background');
    expect(html).not.toContain('access_token');
    expect(html).not.toContain('fill="none"');
    expect(html).not.toContain('stroke="currentColor"');
    expect(html).not.toMatch(/\sstyle\s*=/i);

    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/);
    expect(styleMatch).toBeTruthy();
    const css = styleMatch![1];
    expect((css.match(/\{/g) || []).length).toBe((css.match(/\}/g) || []).length);

    const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    expect(() => new Function(scriptMatch![1])).not.toThrow();
  });
});
