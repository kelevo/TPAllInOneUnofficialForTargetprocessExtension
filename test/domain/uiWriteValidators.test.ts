import { describe, expect, it } from 'vitest';
import { TpValidationError } from '../../src/domain/errors';
import {
  assertSingleEntityTarget,
  assertUserOwnsOrAssigned,
  calculateUpdatedRemain,
  getAuthorInitials,
  isEditableCustomFieldName,
  sortCommentsChronologically,
  validateAddCommentInput,
  validateAddTimeInput,
  validateCustomFieldsUpdate,
  validateEntityStateChange
} from '../../src/domain/uiWriteValidators';
import { filterTimesheetRowsByStage } from '../../src/domain/timesheetBuilder';

describe('uiWriteValidators', () => {
  it('valida correctamente entradas de Add Time y rechaza horas o fechas inválidas', () => {
    const valid = validateAddTimeInput({
      entityId: 142234,
      dateIso: '2026-11-26',
      spentHours: 2.5,
      remainHours: 1.25,
      description: '  Pruebas unitarias  '
    });
    expect(valid).toEqual({
      entityId: 142234,
      dateIso: '2026-11-26',
      spentHours: 2.5,
      remainHours: 1.25,
      description: 'Pruebas unitarias'
    });

    const featureTime = validateAddTimeInput({
      entityId: 142120,
      entityType: 'Feature',
      dateIso: '2026-12-09',
      spentHours: 3,
      remainHours: 5
    });
    expect(featureTime.entityType).toBe('Feature');
    expect(featureTime.remainHours).toBe(5);

    expect(() =>
      validateAddTimeInput({ entityId: 142234, dateIso: '2026-11-26', spentHours: 0 })
    ).toThrow(TpValidationError);
    expect(() =>
      validateAddTimeInput({ entityId: 142234, dateIso: '2026-11-26', spentHours: 25 })
    ).toThrow(TpValidationError);
    expect(() =>
      validateAddTimeInput({
        entityId: 142234,
        dateIso: '2026-11-26',
        spentHours: 2,
        remainHours: -1
      })
    ).toThrow(TpValidationError);
    expect(() =>
      validateAddTimeInput({ entityId: 142234, dateIso: '2026-02-31', spentHours: 2 })
    ).toThrow(TpValidationError);
  });

  it('valida comentarios, convierte formato básico a HTML seguro y rechaza vacíos', () => {
    const res = validateAddCommentInput({
      entityId: 142234,
      rawText: 'Revisado **ok** con `flag`\n- Paso 1',
      notifyCreator: true,
      notifyAssigned: false
    });
    expect(res.sanitizedHtml).toContain('<strong>ok</strong>');
    expect(res.sanitizedHtml).toContain('<code>flag</code>');
    expect(res.sanitizedHtml).toContain('<ul><li>Paso 1</li></ul>');
    expect(res.notifyCreator).toBe(true);
    expect(res.notifyAssigned).toBe(false);

    expect(() => validateAddCommentInput({ entityId: 142234, rawText: '   ' })).toThrow(
      TpValidationError
    );
  });

  it('genera iniciales seguras y ordena comentarios cronológicamente', () => {
    expect(getAuthorInitials('Patrick Hernandez')).toBe('PH');
    expect(getAuthorInitials('Ana')).toBe('AN');
    expect(getAuthorInitials('')).toBe('?');

    const comments = [
      { id: 2, authorName: 'B', createDate: '2026-11-26T12:00:00Z', sanitizedHtml: '<p>Nuevo</p>' },
      { id: 1, authorName: 'A', createDate: '2026-11-20T09:00:00Z', sanitizedHtml: '<p>Viejo</p>' }
    ];
    expect(sortCommentsChronologically(comments, 'oldest').map((c) => c.id)).toEqual([1, 2]);
    expect(sortCommentsChronologically(comments, 'newest').map((c) => c.id)).toEqual([2, 1]);
  });

  it('rechaza arreglos de IDs, IDs inválidos, tipos no autorizados y usuarios ajenos (integridad unitaria)', () => {
    expect(assertSingleEntityTarget(142234, 'Task')).toBe(142234);
    expect(() => assertSingleEntityTarget([142234, 142235])).toThrow(TpValidationError);
    expect(() => assertSingleEntityTarget(0)).toThrow(TpValidationError);
    expect(() => assertSingleEntityTarget(-10)).toThrow(TpValidationError);
    expect(() => assertSingleEntityTarget(12.5)).toThrow(TpValidationError);
    expect(() => assertSingleEntityTarget(142234, 'Project')).toThrow(TpValidationError);

    expect(() => assertUserOwnsOrAssigned(42, [42, 99])).not.toThrow();
    expect(() => assertUserOwnsOrAssigned(42, [])).not.toThrow();
    expect(() => assertUserOwnsOrAssigned(42, [99, 100])).toThrow(TpValidationError);
    expect(() => assertUserOwnsOrAssigned(0, [42])).toThrow(TpValidationError);
  });

  it('valida Custom Fields editables (solo Comentarios Estatus y Objetivo), cambio de estado, descuento de Remain y filtro preservando terminadas con horas', () => {
    expect(isEditableCustomFieldName('Comentarios Estatus')).toBe(true);
    expect(isEditableCustomFieldName('Objetivo')).toBe(true);
    expect(isEditableCustomFieldName('Prioridad_DEV')).toBe(false);

    const cfValid = validateCustomFieldsUpdate({
      entityId: 142121,
      entityType: 'Feature',
      fields: [
        { name: 'Comentarios Estatus', value: 'Listo para pruebas' },
        { name: 'Objetivo', value: 'Reducir tiempos de aprobación' }
      ]
    });
    expect(cfValid.fields).toHaveLength(2);

    expect(() =>
      validateCustomFieldsUpdate({
        entityId: 142121,
        entityType: 'Feature',
        fields: [{ name: 'SpecRef', value: 'NO PERMITIDO' }]
      })
    ).toThrow(TpValidationError);

    expect(
      validateEntityStateChange({ entityId: 142125, entityType: 'Task', stateId: 99 }).stateId
    ).toBe(99);
    expect(() =>
      validateEntityStateChange({ entityId: 142125, entityType: 'Task', stateId: 0 })
    ).toThrow(TpValidationError);

    expect(calculateUpdatedRemain(10, 5)).toBe(5);
    expect(calculateUpdatedRemain(3, 5)).toBe(0);

    const filtered = filterTimesheetRowsByStage(
      [
        {
          key: 'Task:1',
          entityId: 1,
          entityKind: 'Task',
          typeBadge: 'Task',
          title: 'En progreso',
          state: 'En progreso',
          projectName: 'P1',
          dailyHours: [2],
          rowTotalHours: 2
        },
        {
          key: 'Task:2',
          entityId: 2,
          entityKind: 'Task',
          typeBadge: 'Task',
          title: 'Terminada con horas',
          state: 'Terminado',
          projectName: 'P1',
          dailyHours: [4],
          rowTotalHours: 4
        },
        {
          key: 'Task:3',
          entityId: 3,
          entityKind: 'Task',
          typeBadge: 'Task',
          title: 'Terminada sin horas',
          state: 'Terminado',
          projectName: 'P1',
          dailyHours: [0],
          rowTotalHours: 0
        }
      ],
      'En progreso',
      true
    );
    expect(filtered.map((r) => r.entityId)).toEqual([1, 2]);
  });
});
