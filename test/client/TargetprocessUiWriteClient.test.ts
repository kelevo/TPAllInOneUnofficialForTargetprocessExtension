import { describe, expect, it, vi } from 'vitest';
import { TargetprocessUiWriteClient } from '../../src/client/TargetprocessUiWriteClient';
import {
  ALLOWED_UI_WRITE_METHODS,
  assertUiManualPostMethod,
  UiWriteHttpTransport
} from '../../src/client/UiWriteHttpTransport';
import { TpReadOnlyViolationError } from '../../src/domain/errors';

describe('TargetprocessUiWriteClient y UiWriteHttpTransport', () => {
  it('permite únicamente POST en UiWriteHttpTransport y rechaza PUT, PATCH, DELETE y GET', () => {
    expect(Array.from(ALLOWED_UI_WRITE_METHODS)).toEqual(['POST']);
    expect(assertUiManualPostMethod('POST')).toBe('POST');
    for (const forbidden of ['PUT', 'PATCH', 'DELETE', 'GET', '']) {
      expect(() => assertUiManualPostMethod(forbidden)).toThrow(TpReadOnlyViolationError);
    }
  });

  it('envía POST /api/v1/Times y POST /api/v1/Comments correctamente', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const transport: UiWriteHttpTransport = {
      postJson: vi.fn(async (url, body) => {
        calls.push({ url, body });
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Id: 555 }) };
      })
    };

    const client = new TargetprocessUiWriteClient(transport);
    const timeRes = await client.createTimeEntry('https://ptxit.tpondemand.com', 'tok-123', 42, {
      entityId: 142234,
      dateIso: '2026-11-26',
      spentHours: 3,
      remainHours: 1,
      description: 'Pruebas'
    });
    expect(timeRes.id).toBe(555);
    expect(calls[0].url).toContain('/api/v1/Times');
    expect(calls[0].body).toEqual({
      Spent: 3,
      Remain: 1,
      Description: 'Pruebas',
      Date: '2026-11-26',
      Assignable: { Id: 142234 },
      User: { Id: 42 }
    });

    const commentRes = await client.createComment('https://ptxit.tpondemand.com', 'tok-123', 42, {
      entityId: 142234,
      rawText: 'Listo para **QA**',
      notifyCreator: true
    });
    expect(commentRes.id).toBe(555);
    expect(calls[1].url).toContain('/api/v1/Comments');
    expect(calls[1].body).toEqual({
      Description: '<p>Listo para <strong>QA</strong></p>',
      General: { Id: 142234 },
      Owner: { Id: 42 }
    });
  });

  it('sanitiza errores HTTP sin exponer el API_KEY', async () => {
    const secret = 'ui-write-secret-never-leaked';
    const transport: UiWriteHttpTransport = {
      postJson: vi.fn(async () => ({
        status: 500,
        statusText: 'Internal Server Error',
        bodyText: `Error en /api/v1/Times?access_token=${secret}`
      }))
    };

    const client = new TargetprocessUiWriteClient(transport);
    await expect(
      client.createTimeEntry('https://ptxit.tpondemand.com', secret, 42, {
        entityId: 142234,
        dateIso: '2026-11-26',
        spentHours: 1
      })
    ).rejects.toThrow(/\[REDACTED\]/);
  });

  it('rechaza payloads masivos (arreglos de IDs) o userId/entityId inválidos sin invocar HTTP', async () => {
    const postJson = vi.fn();
    const client = new TargetprocessUiWriteClient({ postJson });

    await expect(
      client.createTimeEntry('https://ptxit.tpondemand.com', 'tok-123', 42, {
        entityId: [101, 102] as unknown as number,
        dateIso: '2026-11-26',
        spentHours: 2
      })
    ).rejects.toThrow(/Operación masiva rechazada/);

    await expect(
      client.createComment('https://ptxit.tpondemand.com', 'tok-123', 0, {
        entityId: 142234,
        rawText: 'Intento con usuario inválido'
      })
    ).rejects.toThrow(/usuario autenticado/);

    expect(postJson).not.toHaveBeenCalled();
  });

  it('actualiza CustomFields autorizados (Comentarios Estatus / Objetivo) y EntityState vía POST unitario', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const client = new TargetprocessUiWriteClient({
      postJson: vi.fn(async (url, body) => {
        calls.push({ url, body });
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Id: 142125 }) };
      })
    });

    await client.updateCustomFields('https://ptxit.tpondemand.com', 'tok-123', {
      entityId: 142125,
      entityType: 'Feature',
      fields: [
        { name: 'Comentarios Estatus', value: 'Ajustes completados' },
        { name: 'Objetivo', value: 'Liberar fase 2' }
      ]
    });
    expect(calls[0].url).toContain('/api/v1/Features/142125');
    expect(calls[0].body).toEqual({
      CustomFields: [
        { Name: 'Comentarios Estatus', Value: 'Ajustes completados' },
        { Name: 'Objetivo', Value: 'Liberar fase 2' }
      ]
    });

    await client.updateEntityState('https://ptxit.tpondemand.com', 'tok-123', {
      entityId: 142125,
      entityType: 'Task',
      stateId: 77
    });
    expect(calls[1].url).toContain('/api/v1/Tasks/142125');
    expect(calls[1].body).toEqual({ EntityState: { Id: 77 } });
  });
});
