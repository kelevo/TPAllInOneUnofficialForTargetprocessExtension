import { TpValidationError } from './errors';
import { sanitizeTpHtml } from './htmlSanitizer';
import { TpCommentItem } from './viewModels';

export type AllowedWriteEntityType = 'Task' | 'UserStory' | 'Bug' | 'Feature';

export const ALLOWED_WRITE_ENTITY_TYPES: ReadonlySet<string> = new Set<AllowedWriteEntityType>([
  'Task',
  'UserStory',
  'Bug',
  'Feature'
]);

export const ALLOWED_EDITABLE_CUSTOM_FIELDS: ReadonlySet<string> = new Set([
  'Comentarios Estatus',
  'Objetivo'
]);

export interface CustomFieldUpdateEntry {
  readonly name: string;
  readonly value: string;
}

export interface UpdateCustomFieldsInput {
  readonly entityId: number;
  readonly entityType: AllowedWriteEntityType;
  readonly fields: readonly CustomFieldUpdateEntry[];
}

export interface UpdateEntityStateInput {
  readonly entityId: number;
  readonly entityType: AllowedWriteEntityType;
  readonly stateId: number;
  readonly stateName?: string;
}

/**
 * Determina si un nombre de Custom Field corresponde a los únicos dos campos editables permitidos:
 * `Comentarios Estatus` y `Objetivo`.
 */
export function isEditableCustomFieldName(rawName: string): boolean {
  const normalized = rawName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return normalized === 'comentarios estatus' || normalized === 'objetivo';
}

/**
 * Calcula las horas restantes actualizadas al capturar `spentHours` sobre un `initialRemain` dado.
 * Nunca retorna un número negativo.
 */
export function calculateUpdatedRemain(initialRemain: number, spentHours: number): number {
  if (!Number.isFinite(initialRemain) || initialRemain < 0) {
    return 0;
  }
  if (!Number.isFinite(spentHours) || spentHours <= 0) {
    return Math.round(initialRemain * 100) / 100;
  }
  return Math.max(0, Math.round((initialRemain - spentHours) * 100) / 100);
}

/**
 * Valida la actualización de Custom Fields permitiendo exclusivamente `Comentarios Estatus` y `Objetivo`.
 */
export function validateCustomFieldsUpdate(
  input: UpdateCustomFieldsInput
): { readonly entityId: number; readonly entityType: AllowedWriteEntityType; readonly fields: readonly CustomFieldUpdateEntry[] } {
  const entityId = assertSingleEntityTarget(input.entityId, input.entityType);
  if (!Array.isArray(input.fields) || input.fields.length === 0) {
    throw new TpValidationError('Debes indicar al menos un campo personalizado para actualizar.');
  }

  const validated: CustomFieldUpdateEntry[] = [];
  for (const field of input.fields) {
    const cleanName = String(field.name ?? '').trim();
    if (!isEditableCustomFieldName(cleanName)) {
      throw new TpValidationError(
        `El campo personalizado "${cleanName}" es de solo lectura; solo se permite editar "Comentarios Estatus" y "Objetivo".`
      );
    }
    const cleanValue = String(field.value ?? '').trim();
    if (cleanValue.length > 2000) {
      throw new TpValidationError(`El campo "${cleanName}" no puede exceder 2000 caracteres.`);
    }
    validated.push({ name: cleanName, value: cleanValue });
  }

  return { entityId, entityType: input.entityType, fields: validated };
}

/**
 * Valida un cambio manual de estado (`EntityState`) sobre una única entidad autorizada.
 */
export function validateEntityStateChange(
  input: UpdateEntityStateInput
): { readonly entityId: number; readonly entityType: AllowedWriteEntityType; readonly stateId: number } {
  const entityId = assertSingleEntityTarget(input.entityId, input.entityType);
  if (typeof input.stateId !== 'number' || !Number.isInteger(input.stateId) || input.stateId <= 0) {
    throw new TpValidationError('El ID del estado destino debe ser un entero positivo.');
  }
  return { entityId, entityType: input.entityType, stateId: input.stateId };
}

export interface AddTimeInput {
  readonly entityId: number;
  readonly entityType?: AllowedWriteEntityType;
  readonly dateIso: string; // YYYY-MM-DD
  readonly spentHours: number;
  readonly remainHours?: number;
  readonly description?: string;
}

export interface ValidatedAddTimeInput {
  readonly entityId: number;
  readonly entityType?: AllowedWriteEntityType;
  readonly dateIso: string;
  readonly spentHours: number;
  readonly remainHours?: number;
  readonly description?: string;
}

export interface AddCommentInput {
  readonly entityId: number;
  readonly entityType?: AllowedWriteEntityType;
  readonly rawText: string;
  readonly notifyCreator?: boolean;
  readonly notifyAssigned?: boolean;
}

export interface ValidatedAddCommentInput {
  readonly entityId: number;
  readonly entityType?: AllowedWriteEntityType;
  readonly sanitizedHtml: string;
  readonly notifyCreator: boolean;
  readonly notifyAssigned: boolean;
}

export type CommentSortOrder = 'oldest' | 'newest';

/**
 * Garantiza integridad unitaria: rechaza arreglos de IDs, valores no numéricos,
 * IDs <= 0 y tipos de entidad fuera de la lista permitida.
 */
export function assertSingleEntityTarget(entityId: unknown, entityType?: unknown): number {
  if (Array.isArray(entityId)) {
    throw new TpValidationError(
      'Operación masiva rechazada: solo se permite afectar una única entidad a la vez.'
    );
  }
  if (typeof entityId !== 'number' || !Number.isInteger(entityId) || entityId <= 0) {
    throw new TpValidationError('El ID de la entidad destino debe ser un entero positivo único.');
  }
  if (entityType !== undefined && entityType !== null) {
    if (typeof entityType !== 'string' || !ALLOWED_WRITE_ENTITY_TYPES.has(entityType)) {
      throw new TpValidationError(
        `Tipo de entidad no autorizado para escritura manual: "${String(entityType)}".`
      );
    }
  }
  return entityId;
}

/**
 * Verifica que el usuario autenticado (`loggeduser`) pertenezca a la lista de asignados
 * cuando dicha lista está disponible en la actividad seleccionada.
 */
export function assertUserOwnsOrAssigned(
  userId: number,
  allowedAssigneeIds: readonly number[]
): void {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new TpValidationError('El ID del usuario autenticado no es válido.');
  }
  if (allowedAssigneeIds.length > 0 && !allowedAssigneeIds.includes(userId)) {
    throw new TpValidationError(
      'No puedes imputar horas en una actividad que no está asignada a tu usuario.'
    );
  }
}

function isValidIsoCalendarDate(dateIso: string): boolean {
  const trimmed = dateIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return false;
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

function escapeHtmlBasic(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Valida los campos del modal manual "Add Time" antes de enviar `POST /api/v1/Times`.
 * Módulo de dominio puro sin dependencias de `vscode`.
 */
export function validateAddTimeInput(input: AddTimeInput): ValidatedAddTimeInput {
  const validEntityId = assertSingleEntityTarget(input.entityId, input.entityType);

  const dateIso = String(input.dateIso ?? '').trim();
  if (!isValidIsoCalendarDate(dateIso)) {
    throw new TpValidationError('La fecha seleccionada no es válida (formato esperado YYYY-MM-DD).');
  }

  if (typeof input.spentHours !== 'number' || !Number.isFinite(input.spentHours) || input.spentHours <= 0) {
    throw new TpValidationError('Las horas invertidas (Spent) deben ser mayores a 0.');
  }
  if (input.spentHours > 24) {
    throw new TpValidationError('Las horas invertidas (Spent) no pueden exceder 24 horas en un mismo día.');
  }

  let remainHours: number | undefined;
  if (input.remainHours !== undefined && input.remainHours !== null) {
    if (
      typeof input.remainHours !== 'number' ||
      !Number.isFinite(input.remainHours) ||
      input.remainHours < 0 ||
      input.remainHours > 1000
    ) {
      throw new TpValidationError('Las horas restantes (Remain) deben ser un número mayor o igual a 0.');
    }
    remainHours = Math.round(input.remainHours * 100) / 100;
  }

  const trimmedDesc = input.description?.trim();
  if (trimmedDesc && trimmedDesc.length > 2000) {
    throw new TpValidationError('La descripción del tiempo no puede exceder 2000 caracteres.');
  }

  return {
    entityId: validEntityId,
    entityType: input.entityType,
    dateIso,
    spentHours: Math.round(input.spentHours * 100) / 100,
    remainHours,
    description: trimmedDesc || undefined
  };
}

/**
 * Convierte texto plano / formato básico Markdown del compositor `+ Add comment`
 * en HTML limpio y sanitizado para `POST /api/v1/Comments`.
 */
export function formatCommentTextToSafeHtml(rawText: string): string {
  const escaped = escapeHtmlBasic(rawText.trim());
  const withInline = escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = withInline.split(/\r?\n/);
  const blocks: string[] = [];
  let listItems: string[] = [];

  const flushList = (): void => {
    if (listItems.length > 0) {
      blocks.push(`<ul>${listItems.join('')}</ul>`);
      listItems = [];
    }
  };

  for (const line of lines) {
    const bulletMatch = /^\s*[-*]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      listItems.push(`<li>${bulletMatch[1]}</li>`);
    } else {
      flushList();
      if (line.trim()) {
        blocks.push(`<p>${line}</p>`);
      }
    }
  }
  flushList();

  return sanitizeTpHtml(blocks.join(''));
}

/**
 * Valida la entrada del compositor `+ Add comment` antes de enviar `POST /api/v1/Comments`.
 */
export function validateAddCommentInput(input: AddCommentInput): ValidatedAddCommentInput {
  const validEntityId = assertSingleEntityTarget(input.entityId, input.entityType);

  const trimmed = String(input.rawText ?? '').trim();
  if (!trimmed) {
    throw new TpValidationError('El comentario no puede estar vacío.');
  }
  if (trimmed.length > 4000) {
    throw new TpValidationError('El comentario no puede exceder 4000 caracteres.');
  }

  const sanitizedHtml = formatCommentTextToSafeHtml(trimmed);
  if (!sanitizedHtml) {
    throw new TpValidationError('El comentario no contiene contenido válido.');
  }

  return {
    entityId: validEntityId,
    entityType: input.entityType,
    sanitizedHtml,
    notifyCreator: Boolean(input.notifyCreator),
    notifyAssigned: Boolean(input.notifyAssigned)
  };
}

/**
 * Calcula hasta 2 iniciales seguras para el avatar de fallback de un autor de comentario.
 */
export function getAuthorInitials(fullName: string | null | undefined): string {
  const clean = String(fullName ?? '').trim();
  if (!clean) {
    return '?';
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

/**
 * Ordena comentarios cronológicamente (`oldest` = más antiguos primero, `newest` = más recientes primero).
 */
export function sortCommentsChronologically(
  comments: readonly TpCommentItem[],
  order: CommentSortOrder
): TpCommentItem[] {
  const copy = [...comments];
  copy.sort((a, b) => {
    const aMs = a.createDate ? Date.parse(a.createDate) : 0;
    const bMs = b.createDate ? Date.parse(b.createDate) : 0;
    const safeA = Number.isFinite(aMs) ? aMs : 0;
    const safeB = Number.isFinite(bMs) ? bMs : 0;
    const diff = safeA !== safeB ? safeA - safeB : a.id - b.id;
    return order === 'oldest' ? diff : -diff;
  });
  return copy;
}
