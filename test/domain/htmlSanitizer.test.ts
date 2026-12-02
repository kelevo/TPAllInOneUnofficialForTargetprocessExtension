import { describe, expect, it } from 'vitest';
import { sanitizeTpHtml } from '../../src/domain/htmlSanitizer';

describe('sanitizeTpHtml', () => {
  it('conserva formato seguro y enlaces https con rel noopener noreferrer', () => {
    const html =
      '<p>Detalle <strong>importante</strong> con <a href="https://ptxit.tpondemand.com/entity/142121">enlace</a>.</p><ul><li>Punto 1</li></ul>';
    const sanitized = sanitizeTpHtml(html);

    expect(sanitized).toContain('<p>Detalle <strong>importante</strong>');
    expect(sanitized).toContain(
      '<a href="https://ptxit.tpondemand.com/entity/142121" target="_blank" rel="noopener noreferrer">enlace</a>'
    );
    expect(sanitized).toContain('<ul><li>Punto 1</li></ul>');
  });

  it('elimina scripts, iframes, estilos y manejadores de eventos inline', () => {
    const malicious =
      '<div onclick="alert(1)">Texto</div><script>fetch("https://evil.test")</script><iframe src="https://evil.test"></iframe><img src="x" onerror="alert(2)">';
    const sanitized = sanitizeTpHtml(malicious);

    expect(sanitized).toContain('<div>Texto</div>');
    expect(sanitized).not.toMatch(/<script/i);
    expect(sanitized).not.toMatch(/<iframe/i);
    expect(sanitized).not.toMatch(/onclick/i);
    expect(sanitized).not.toMatch(/onerror/i);
    expect(sanitized).not.toContain('evil.test');
  });

  it('neutraliza enlaces con esquema javascript: o data:', () => {
    const html =
      '<a href="javascript:alert(1)">Peligroso</a> <a href="data:text/html,<script>alert(1)</script>">Data</a>';
    const sanitized = sanitizeTpHtml(html);

    expect(sanitized).not.toMatch(/javascript:/i);
    expect(sanitized).not.toMatch(/data:/i);
    expect(sanitized).toContain('<a>Peligroso</a>');
  });
});
