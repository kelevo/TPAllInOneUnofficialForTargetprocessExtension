import { describe, expect, it } from 'vitest';
import {
  detectSddDrift,
  formatDriftReportAsMarkdown
} from '../../src/domain/sddDriftDetector';

describe('sddDriftDetector', () => {
  it('detecta Desincronizado cuando hay comentarios en TP posteriores al spec local', () => {
    const report = detectSddDrift({
      tpItems: [
        {
          id: 142234,
          kind: 'Task',
          title: 'Implementar rechazo',
          canonicalStage: 'En progreso',
          modifyDate: '2026-11-26T15:00:00Z',
          latestCommentDate: '2026-11-26T15:00:00Z'
        }
      ],
      localSpecs: [
        {
          changeName: '142234-implementar-rechazo',
          referencedEntityIds: [142234],
          lastModifiedIso: '2026-11-20T10:00:00Z'
        }
      ],
      gitCommits: [{ hash: 'abc1234', dateIso: '2026-11-21T09:00:00Z', message: 'feat(#142234): base' }]
    });

    expect(report.outOfSyncCount).toBe(1);
    expect(report.items[0].status).toBe('Desincronizado');
    expect(report.items[0].alerts[0].code).toBe('TP_UPDATED_AFTER_SPEC');

    const md = formatDriftReportAsMarkdown(report);
    expect(md).toContain('Desincronizado');
    expect(md).toContain('TP_UPDATED_AFTER_SPEC');
  });

  it('clasifica Sincronizado cuando TP, spec local y commits están alineados', () => {
    const report = detectSddDrift({
      tpItems: [
        {
          id: 142234,
          kind: 'Task',
          title: 'Implementar rechazo',
          canonicalStage: 'En progreso',
          modifyDate: '2026-11-20T09:00:00Z',
          latestCommentDate: '2026-11-19T12:00:00Z'
        }
      ],
      localSpecs: [
        {
          changeName: '142234-implementar-rechazo',
          referencedEntityIds: [142234],
          lastModifiedIso: '2026-11-21T10:00:00Z'
        }
      ],
      gitCommits: [{ hash: 'def5678', dateIso: '2026-11-22T11:00:00Z', message: 'feat: #142234 listo' }]
    });

    expect(report.synchronizedCount).toBe(1);
    expect(report.items[0].status).toBe('Sincronizado');
    expect(report.items[0].alerts).toEqual([]);
  });

  it('detecta Riesgo de drift cuando hay commits locales pero TP sigue en Abierto', () => {
    const report = detectSddDrift({
      tpItems: [
        {
          id: 142235,
          kind: 'Task',
          title: 'Actualizar estatus',
          canonicalStage: 'To Do (Abierto)'
        }
      ],
      localSpecs: [],
      gitCommits: [{ hash: 'aaa1111', dateIso: '2026-11-26T10:00:00Z', message: 'wip #142235' }]
    });

    expect(report.riskCount).toBe(1);
    expect(report.items[0].status).toBe('Riesgo de drift');
    expect(report.items[0].alerts[0].code).toBe('CODE_AHEAD_OF_TP_STAGE');
  });
});
