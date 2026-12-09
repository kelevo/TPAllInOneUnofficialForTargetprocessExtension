import { describe, expect, it } from 'vitest';
import { buildSidebarWebviewHtml } from '../../src/views/sidebarHtmlBuilder';

describe('buildSidebarWebviewHtml', () => {
  it('incluye CSP estricta con nonce y todos los controles del diseño Figma sin secretos', () => {
    const html = buildSidebarWebviewHtml({
      cspSource: 'vscode-webview://sidebar-test',
      nonce: 'nonce-sidebar-01'
    });

    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-nonce-sidebar-01'");
    expect(html).toContain("style-src vscode-webview://sidebar-test 'nonce-nonce-sidebar-01'");
    expect(html).toContain('Bienvenid@');
    expect(html).toContain('modeInfoBtn');
    expect(html).toContain('modeInfoTooltip');
    expect(html).toContain('agregar horas y publicar comentarios');
    expect(html).not.toContain('global-readonly-pill');
    expect(html).toContain('tree-icon-btn');
    expect(html).toContain('tabQaTests');
    expect(html).toContain('qaSection');
    expect(html).toContain('Mis Test Plans (QA)');
    expect(html).toContain('Pruebas QA');
    expect(html).toContain('Tiempos');
    expect(html).toContain('Asignaciones');
    expect(html).toContain('Notificaciones');
    expect(html).toContain('Dashboard');
    expect(html).toContain('notif-group-heading');
    expect(html).not.toContain('>Asig.<');
    expect(html).not.toContain('>Alertas<');
    expect(html).not.toContain('>Panel<');
    expect(html).toContain('tsSidebarStageSelect');
    expect(html).toContain('notifTabCount');
    expect(html).toContain('dashboardRoot');
    expect(html).toContain('Tabla completa');
    expect(html).toContain('tsExportMonthSelect');
    expect(html).toContain('tsExportExcelBtn');
    expect(html).toContain('ts-fixed-footer');
    expect(html).toContain('role="tablist" aria-label="Filtrar por día"');
    expect(html).not.toContain('tsPrevBtn');
    expect(html).not.toContain('tsNextBtn');
    expect(html).not.toContain('tsDatePicker');
    expect(html).not.toContain('type="date"');
    expect(html).toContain('userAvatarImg');
    expect(html).toContain('img-src vscode-webview://sidebar-test https: data:');
    expect(html).toContain('Proyecto');
    expect(html).toContain('Equipo / Área');
    expect(html).toContain('Usuario');
    expect(html).toContain('Limpiar filtros');
    expect(html).toContain('openSettingsMenu');
    expect(html).toContain('--vscode-activityBarBadge-background');
    expect(html).not.toContain('access_token');
    expect(html).toContain('Busca para agregar');
    expect(html).toContain('ts-empty-center');
    expect(html).not.toContain('fill="none"');
    expect(html).not.toContain('stroke="currentColor"');
    // Garantiza que ningún atributo inline `style="..."` sea bloqueado por CSP estricta
    expect(html).not.toMatch(/\sstyle\s*=/i);
    expect(html).toContain('padding: 6px 34px 6px 12px');
    expect(html).toContain('::-webkit-inner-spin-button');
    expect(html).toContain('--tp-color-feature: #E4B007');
    expect(html).toContain('--tp-color-us: #4DE407');
    expect(html).toContain('--tp-color-task: #02FDFD');
    expect(html).toContain('--tp-color-bug: #F14C4C');
    expect(html).toContain('--tp-color-qa: #FF08D6');
    expect(html).toContain('stageFilterSelect');
    expect(html).toContain('search-stage-row');
    expect(html).toContain('grid-template-columns: 2fr 1fr');
    expect(html).toContain('children-feature');
    expect(html).toContain('children-us');
    expect(html).toContain('notif-group-qa');

    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/);
    expect(styleMatch).toBeTruthy();
    const css = styleMatch![1];
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);

    const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    expect(() => new Function(scriptMatch![1])).not.toThrow();
  });
});
