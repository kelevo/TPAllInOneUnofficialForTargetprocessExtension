import { describe, expect, it, vi } from 'vitest';
import { HttpGetOptions, HttpResponse, HttpTransport } from '../../src/client/HttpTransport';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { detectSddDrift } from '../../src/domain/sddDriftDetector';
import { extractSddRulesAndAmbiguities } from '../../src/domain/sddRuleExtractor';
import { generateOpenSpecBundle } from '../../src/domain/sddSpecGenerator';
import { ALLOWED_MCP_TOOL_NAMES } from '../../src/mcp/readOnlyTools';

describe('Integración Fase 4 — Pipeline Inteligencia SDD Solo Lectura', () => {
  it('ejecuta extracción → generación OpenSpec/test-cases → detección de drift usando exclusivamente GET', async () => {
    const requestedUrls: string[] = [];

    const mockTransport: HttpTransport = {
      get: vi.fn(async (url: string, _options?: HttpGetOptions): Promise<HttpResponse> => {
        requestedUrls.push(url);
        if (url.includes('/api/v1/Tasks/142236')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Id: 142236,
              Name: 'T-F05-03-03 Desbloquear registro',
              Description: '<p>Debe desbloquear el registro al rechazar la solicitud.</p>',
              EntityState: { Name: 'En progreso' },
              Project: { Id: 141746, Name: 'Cancelación de cargos por excedentes' },
              ModifyDate: '/Date(1795690800000)/'
            })
          };
        }
        if (url.includes('/api/v1/Comments')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 700,
                  Description: '<p>Obligatorio conservar EDIT_AMNT_FLAG = 2 para Auditoría.</p>',
                  CreateDate: '/Date(1795694400000)/',
                  Owner: { FullName: 'Arquitecto QA' }
                }
              ]
            })
          };
        }
        if (url.includes('/api/v1/Attachments')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [{ Id: 88, Name: 'flujo_rechazo.pdf', MimeType: 'application/pdf' }]
            })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(mockTransport);
    const detail = await client.getActivityDetail(
      'https://ptxit.tpondemand.com',
      'valid-readonly-token',
      'Task',
      142236
    );

    // 1. Verificar que el transporte solo recibió invocaciones GET (sin métodos de escritura)
    expect(requestedUrls.length).toBeGreaterThanOrEqual(3);
    expect(detail.attachments?.[0]?.name).toBe('flujo_rechazo.pdf');

    // 2. Extractor de reglas implícitas y ambigüedades
    const analysis = extractSddRulesAndAmbiguities({ detail });
    expect(analysis.technicalSignals.dbFieldsOrFlags).toContain('EDIT_AMNT_FLAG');
    expect(analysis.technicalSignals.attachments).toContain('flujo_rechazo.pdf');

    // 3. Generador de artefactos OpenSpec + matriz test-cases.md
    const bundle = generateOpenSpecBundle({
      detail,
      analysis,
      domainName: 'desbloqueo-rechazo'
    });
    expect(Object.keys(bundle.files)).toHaveLength(5);
    expect(bundle.files['test-cases/test-cases.md']).toContain('Permisos / Roles');

    // 4. Detector de drift contra un spec local desactualizado
    const drift = detectSddDrift({
      tpItems: [
        {
          id: detail.id,
          kind: detail.kind,
          title: detail.title,
          canonicalStage: detail.canonicalStage,
          modifyDate: detail.modifyDate,
          latestCommentDate: detail.comments[0]?.createDate
        }
      ],
      localSpecs: [
        {
          changeName: bundle.changeName,
          referencedEntityIds: [detail.id],
          lastModifiedIso: '2025-01-01T00:00:00Z'
        }
      ],
      gitCommits: []
    });
    expect(drift.outOfSyncCount).toBe(1);

    // 5. Garantía MCP Read-Only intacta (exactamente 4 tools, cero mutaciones)
    expect(ALLOWED_MCP_TOOL_NAMES).toEqual([
      'tp_get_assignments',
      'tp_get_entity_detail',
      'tp_get_tree',
      'tp_search_backlog'
    ]);
  });
});
