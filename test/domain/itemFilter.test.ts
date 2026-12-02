import { describe, expect, it } from 'vitest';
import {
  applyActivityFilters,
  createDefaultFilterState,
  filterViews
} from '../../src/domain/itemFilter';
import { normalizeStage } from '../../src/domain/stageNormalizer';
import { formatShortDateEs, parseTpDate, TpActivityItem, TpViewDefinition } from '../../src/domain/viewModels';

const sampleItems: TpActivityItem[] = [
  {
    id: 142121,
    kind: 'UserStory',
    typeBadge: 'US',
    title: 'Story Board Fiscal',
    rawStage: 'In Progress',
    canonicalStage: normalizeStage('In Progress'),
    project: { id: 10, name: 'Fiscal' },
    team: { id: 100, name: 'DesarrolloTI' },
    parent: { kind: 'Feature', id: 200, name: 'Facturación' },
    assignees: [{ id: 42, fullName: 'Patricio Dev', login: 'patricio' }],
    entityUrl: 'https://ptxit.tpondemand.com/entity/142121'
  },
  {
    id: 142199,
    kind: 'Bug',
    typeBadge: 'Bug',
    title: 'Error en cálculo de IVA',
    rawStage: 'En pruebas',
    canonicalStage: normalizeStage('En pruebas'),
    project: { id: 20, name: 'Admon' },
    team: { id: 200, name: 'Soporte' },
    assignees: [{ id: 77, fullName: 'Laura QA', login: 'laura' }],
    entityUrl: 'https://ptxit.tpondemand.com/entity/142199'
  }
];

describe('itemFilter y filterViews', () => {
  it('filtra vistas por pestaña FAVORITES/ALL y búsqueda por nombre o carpeta sin acentos', () => {
    const views: TpViewDefinition[] = [
      {
        id: 'v1',
        name: 'Story Board x Usuario Fisc/Admon',
        folder: 'Operación Fiscal',
        isFavorite: true,
        isRemoteFavorite: true,
        entityTypes: ['UserStory'],
        source: 'views-api'
      },
      {
        id: 'v2',
        name: 'Seguimiento BUGs por Desarrollador',
        folder: 'Calidad',
        isFavorite: false,
        isRemoteFavorite: false,
        entityTypes: ['Bug'],
        source: 'views-api'
      }
    ];

    expect(filterViews(views, 'FAVORITES', '')).toHaveLength(1);
    expect(filterViews(views, 'ALL', 'bugs').map((v) => v.id)).toEqual(['v2']);
    expect(filterViews(views, 'ALL', 'operacion').map((v) => v.id)).toEqual(['v1']);
  });

  it('aplica filtros combinados de Proyecto, Equipo, Usuario (ME) y Texto/ID', () => {
    const base = createDefaultFilterState();

    const byMe = applyActivityFilters(sampleItems, { ...base, userId: 'ME' }, 42);
    expect(byMe.visibleItems.map((i) => i.id)).toEqual([142121]);
    expect(byMe.totalLoaded).toBe(2);
    expect(byMe.totalAfterTopFilters).toBe(1);

    const byCode = applyActivityFilters(sampleItems, { ...base, searchText: 'US-142121' }, 42);
    expect(byCode.visibleItems.map((i) => i.id)).toEqual([142121]);

    const combined = applyActivityFilters(
      sampleItems,
      {
        ...base,
        projectId: 10,
        teamId: 100,
        stageKey: 'En progreso'
      },
      42
    );
    expect(combined.visibleItems.map((i) => i.id)).toEqual([142121]);
    expect(combined.stageTabs.find((t) => t.key === 'En progreso')?.count).toBe(1);

    // Orden alfabético por título en visibleItems
    const allSorted = applyActivityFilters(sampleItems, base, 42);
    expect(allSorted.visibleItems.map((i) => i.title)).toEqual([
      'Error en cálculo de IVA',
      'Story Board Fiscal'
    ]);
  });

  it('parsea fechas Microsoft JSON e ISO 8601 de forma segura', () => {
    const msIso = parseTpDate('/Date(1700000000000-0600)/');
    expect(msIso).toBe('2023-11-14T22:13:20.000Z');
    expect(formatShortDateEs(msIso)).toBe('14/11/2023');
    expect(parseTpDate('invalid-date')).toBeUndefined();
    expect(formatShortDateEs(undefined)).toBeUndefined();
  });
});
