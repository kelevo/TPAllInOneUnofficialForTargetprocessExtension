import { describe, expect, it } from 'vitest';
import { buildTimesheetWebviewHtml } from '../../src/views/timesheetHtmlBuilder';

describe('buildTimesheetWebviewHtml', () => {
  it('incluye CSP estricta con nonce, fila de días sticky, grupos de proyecto contraíbles, Previo/Siguiente en barra superior y cero style inline o secretos', () => {
    const html = buildTimesheetWebviewHtml({
      cspSource: 'vscode-webview://timesheet-test',
      nonce: 'nonce-ts-77'
    });

    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-nonce-ts-77'");
    expect(html).toContain('Hoja de tiempos semanal');
    expect(html).not.toContain('Solo lectura (GET)');
    expect(html).toContain('Totales diarios');
    expect(html).toContain('position: sticky;');
    expect(html).toContain('height: 100vh;');
    expect(html).toContain('<span>Previo</span>');
    expect(html).toContain('<span>Siguiente</span>');
    expect(html).toContain('Contraer todo');
    expect(html).toContain('Expandir todo');
    expect(html).toContain('Actualizar');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('project-group-row');
    expect(html).toContain('addTimeModal');
    expect(html).toContain('Spent (hours)');
    expect(html).toContain('Remain (hours)');
    expect(html).toContain('Save');
    expect(html).toContain('col-state');
    expect(html).toContain('type="checkbox"');
    expect(html).not.toContain('« Mes ant.');
    expect(html).not.toContain('Mes sig. »');
    expect(html).not.toContain('inlinePrevBtn');
    expect(html).not.toContain('<th>Proyecto</th>');
    expect(html).not.toContain('type="date"');
    expect(html).not.toContain('access_token');
    expect(html).toContain('tsSearchInput');
    expect(html).not.toContain('fill="none"');
    expect(html).not.toContain('stroke="currentColor"');
    expect(html).not.toMatch(/\sstyle\s*=/i);
    expect(html).not.toContain('>×<');
    expect(html).toContain('modal-close-btn');
    expect(html).toContain('tsStageFilterSelect');
    expect(html).toContain('initialRemainValue');
    expect(html).toContain('::-webkit-inner-spin-button');
    expect(html).toContain('appearance: textfield');
    expect(html).toContain('--tp-color-feature: #E4B007');
    expect(html).toContain('--tp-color-us: #4DE407');
    expect(html).toContain('--tp-color-task: #02FDFD');
    expect(html).toContain('--tp-color-bug: #F14C4C');
    expect(html).toContain('ts-rail-project');
    expect(html).toContain('ts-rail-feature');
    expect(html).toContain('ts-rail-us');
    expect(html).toContain('kind-pill-feature');
    expect(html).toContain('kind-pill-us');
    expect(html).toContain('kind-pill-task');

    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/);
    expect(styleMatch).toBeTruthy();
    const css = styleMatch![1];
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);

    const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    expect(() => new Function(scriptMatch![1])).not.toThrow();
  });
});
