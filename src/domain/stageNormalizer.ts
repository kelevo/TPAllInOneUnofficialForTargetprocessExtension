import { TpActivityItem } from './viewModels';

export const ALL_STAGES_KEY = 'Todas';

export const CANONICAL_STAGES = [
  'To Do (Abierto)',
  'Planeado',
  'En progreso',
  'En pruebas',
  'Preliberacion a QA',
  'Terminado'
] as const;

export type CanonicalStage = (typeof CANONICAL_STAGES)[number];

export interface StageTabSummary {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  readonly isCanonical: boolean;
}

const STAGE_ALIASES: Readonly<Record<string, CanonicalStage>> = {
  'to do (abierto)': 'To Do (Abierto)',
  'to do': 'To Do (Abierto)',
  todo: 'To Do (Abierto)',
  abierto: 'To Do (Abierto)',
  open: 'To Do (Abierto)',
  new: 'To Do (Abierto)',
  nuevo: 'To Do (Abierto)',
  backlog: 'To Do (Abierto)',
  pendiente: 'To Do (Abierto)',
  planeado: 'Planeado',
  planned: 'Planeado',
  ready: 'Planeado',
  listo: 'Planeado',
  'ready for dev': 'Planeado',
  'por iniciar': 'Planeado',
  'en progreso': 'En progreso',
  'in progress': 'En progreso',
  'in dev': 'En progreso',
  desarrollo: 'En progreso',
  'en desarrollo': 'En progreso',
  coding: 'En progreso',
  doing: 'En progreso',
  'en pruebas': 'En pruebas',
  'in testing': 'En pruebas',
  testing: 'En pruebas',
  qa: 'En pruebas',
  'en qa': 'En pruebas',
  test: 'En pruebas',
  'preliberacion a qa': 'Preliberacion a QA',
  'pre-liberacion a qa': 'Preliberacion a QA',
  'pre qa': 'Preliberacion a QA',
  'pre-qa': 'Preliberacion a QA',
  'ready for qa': 'Preliberacion a QA',
  preliberacion: 'Preliberacion a QA',
  terminado: 'Terminado',
  done: 'Terminado',
  closed: 'Terminado',
  cerrado: 'Terminado',
  finalizado: 'Terminado',
  completed: 'Terminado',
  resolved: 'Terminado',
  resuelto: 'Terminado',
  released: 'Terminado'
};

export function normalizeSearchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normaliza el nombre de etapa proveniente de Targetprocess hacia una de las
 * 6 etapas canónicas cuando coincide con un alias conocido, o preserva el nombre
 * original de la instancia para no ocultar actividades con etapas personalizadas.
 */
export function normalizeStage(rawStage: string | undefined): string {
  const trimmed = rawStage?.trim();
  if (!trimmed) {
    return 'Sin etapa';
  }
  const lookupKey = normalizeSearchToken(trimmed);
  return STAGE_ALIASES[lookupKey] ?? trimmed;
}

export function buildStageTabs(items: readonly TpActivityItem[]): StageTabSummary[] {
  const counts = new Map<string, number>();
  const canonicalSet = new Set<string>(CANONICAL_STAGES);

  for (const item of items) {
    const stage = item.canonicalStage || normalizeStage(item.rawStage);
    counts.set(stage, (counts.get(stage) ?? 0) + 1);
  }

  const tabs: StageTabSummary[] = [
    {
      key: ALL_STAGES_KEY,
      label: ALL_STAGES_KEY,
      count: items.length,
      isCanonical: true
    }
  ];

  for (const stage of CANONICAL_STAGES) {
    tabs.push({
      key: stage,
      label: stage,
      count: counts.get(stage) ?? 0,
      isCanonical: true
    });
  }

  const extraStages = Array.from(counts.keys())
    .filter((stage) => !canonicalSet.has(stage))
    .sort((a, b) => a.localeCompare(b, 'es'));

  for (const extra of extraStages) {
    tabs.push({
      key: extra,
      label: extra,
      count: counts.get(extra) ?? 0,
      isCanonical: false
    });
  }

  return tabs;
}
