import { describe, expect, it, vi } from 'vitest';
import { HttpResponse, HttpTransport } from '../../src/client/HttpTransport';
import { SanitizedLogger, TargetprocessClient } from '../../src/client/TargetprocessClient';
import { TpAuthError, TpNetworkError, TpValidationError } from '../../src/domain/errors';

describe('TargetprocessClient', () => {
  it('valida conexión contra GET /api/v1/Users/loggeduser y mapea el usuario', async () => {
    const calls: string[] = [];
    const logs: string[] = [];
    const secret = 'tp-super-secret-token-987654';

    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        calls.push(url);
        return {
          status: 200,
          statusText: 'OK',
          bodyText: JSON.stringify({
            Id: 42,
            FullName: 'Patricio Developer',
            Login: 'patricio',
            Email: 'patricio@ptxit.com'
          })
        };
      })
    };

    const logger: SanitizedLogger = {
      info: (msg) => logs.push(msg),
      error: (msg) => logs.push(msg)
    };

    const client = new TargetprocessClient(transport, { logger });
    const user = await client.validateConnection('https://ptxit.tpondemand.com/', secret);

    expect(user).toEqual({
      id: 42,
      fullName: 'Patricio Developer',
      login: 'patricio',
      email: 'patricio@ptxit.com'
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('https://ptxit.tpondemand.com/api/v1/Users/loggeduser');
    expect(logs.join('\n')).not.toContain(secret);
    expect(logs.join('\n')).not.toContain('access_token');
  });

  it('lanza TpAuthError en HTTP 401/403 sin filtrar el API_KEY', async () => {
    const secret = 'mi-api-key-privada-401';
    const logs: string[] = [];
    const transport: HttpTransport = {
      get: vi.fn(async () => ({
        status: 401,
        statusText: 'Unauthorized',
        bodyText: 'Unauthorized'
      }))
    };

    const client = new TargetprocessClient(transport, {
      logger: {
        info: (m) => logs.push(m),
        error: (m) => logs.push(m)
      }
    });

    await expect(
      client.validateConnection('https://ptxit.tpondemand.com', secret)
    ).rejects.toThrow(TpAuthError);

    expect(logs.join('\n')).not.toContain(secret);
  });

  it('sanitiza errores de red que incluyan la URL con access_token', async () => {
    const secret = 'token-confidencial-en-error-de-red';
    const logs: string[] = [];
    const transport: HttpTransport = {
      get: vi.fn(async (url: string) => {
        throw new Error(`ETIMEDOUT al conectar con ${url}`);
      })
    };

    const client = new TargetprocessClient(transport, {
      logger: {
        info: (m) => logs.push(m),
        error: (m) => logs.push(m)
      }
    });

    try {
      await client.validateConnection('https://ptxit.tpondemand.com', secret);
      expect.unreachable('Debió lanzar TpNetworkError');
    } catch (error) {
      expect(error).toBeInstanceOf(TpNetworkError);
      const message = (error as Error).message;
      expect(message).not.toContain(secret);
      expect(message).toContain('[REDACTED]');
    }

    expect(logs.join('\n')).not.toContain(secret);
  });

  it('rechaza URLs HTTP inseguras antes de invocar el transporte', async () => {
    const getSpy = vi.fn();
    const client = new TargetprocessClient({ get: getSpy });

    await expect(
      client.validateConnection('http://ptxit.tpondemand.com', 'token')
    ).rejects.toThrow(TpValidationError);

    expect(getSpy).not.toHaveBeenCalled();
  });

  it('consulta entidades asignadas vía GET y soporta paginación Next en el mismo origen HTTPS', async () => {
    const requestedUrls: string[] = [];
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        requestedUrls.push(url);
        if (url.includes('/api/v1/UserStories') && !url.includes('skip=200')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 142121,
                  Name: 'Historia 1',
                  EntityState: { Name: 'In Progress' },
                  Project: { Id: 10, Name: 'Proyecto Alpha' },
                  Feature: { Id: 200, Name: 'Feature Base', Project: { Id: 10, Name: 'Proyecto Alpha' } },
                  Progress: 0.5,
                  TimeSpent: 4,
                  Effort: 8
                }
              ],
              Next: 'https://ptxit.tpondemand.com/api/v1/UserStories?format=json&skip=200'
            })
          };
        }
        if (url.includes('/api/v1/UserStories') && url.includes('skip=200')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 142122,
                  Name: 'Historia 2',
                  EntityState: { Name: 'Open' },
                  Project: { Id: 10, Name: 'Proyecto Alpha' }
                }
              ]
            })
          };
        }
        return {
          status: 200,
          statusText: 'OK',
          bodyText: JSON.stringify({ Items: [] })
        };
      })
    };

    const client = new TargetprocessClient(transport);
    const data = await client.getAssignedWorkItems('https://ptxit.tpondemand.com', 'valid-token', 42);

    expect(data.userStories).toHaveLength(2);
    expect(data.userStories[0].id).toBe(142121);
    expect(data.userStories[0].progress).toEqual({
      progressPercent: 50,
      timeSpentHours: 4,
      timeRemainHours: undefined,
      effortHours: 8
    });
    expect(requestedUrls.length).toBe(5);
  });

  it('degrada elegantemente getFilterCatalogs si Teams devuelve error no-401', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/v1/Projects')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({ Items: [{ Id: 10, Name: 'Fiscal', IsActive: true }] })
          };
        }
        if (url.includes('/api/v1/Teams')) {
          return { status: 404, statusText: 'Not Found', bodyText: '' };
        }
        if (url.includes('/api/v1/Users')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({ Items: [{ Id: 42, FullName: 'Patricio Dev', Login: 'patricio' }] })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(transport);
    const catalogs = await client.getFilterCatalogs('https://ptxit.tpondemand.com', 'valid-token');

    expect(catalogs.projects).toEqual([{ id: 10, name: 'Fiscal' }]);
    expect(catalogs.teams).toEqual([]);
    expect(catalogs.users).toEqual([{ id: 42, fullName: 'Patricio Dev', login: 'patricio' }]);
  });

  it('obtiene detalle de solo lectura con HTML sanitizado vía GET', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (): Promise<HttpResponse> => ({
        status: 200,
        statusText: 'OK',
        bodyText: JSON.stringify({
          Id: 142121,
          Name: 'Historia con HTML',
          Description: '<p>Hola</p><script>alert(1)</script>',
          EntityState: { Name: 'In Progress' },
          Project: { Id: 10, Name: 'Fiscal' },
          Team: { Id: 5, Name: 'DesarrolloTI' },
          ModifyDate: '/Date(1700000000000-0600)/'
        })
      }))
    };

    const client = new TargetprocessClient(transport);
    const detail = await client.getActivityDetail(
      'https://ptxit.tpondemand.com',
      'valid-token',
      'UserStory',
      142121
    );

    expect(detail.id).toBe(142121);
    expect(detail.canonicalStage).toBe('En progreso');
    expect(detail.team?.name).toBe('DesarrolloTI');
    expect(detail.sanitizedDescriptionHtml).toContain('<p>Hola</p>');
    expect(detail.sanitizedDescriptionHtml).not.toMatch(/<script/i);
  });

  it('no solicita Feature directo en /api/v1/Tasks y hace fallback seguro ante HTTP 400 logueando detalle sanitizado', async () => {
    const requestedUrls: string[] = [];
    const logs: string[] = [];
    const secret = 'secreto-400-no-loguear';

    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        requestedUrls.push(url);
        if (url.includes('/api/v1/Tasks') && url.includes('PlannedStartDate')) {
          return {
            status: 400,
            statusText: 'Bad Request',
            bodyText: JSON.stringify({
              Status: 'BadRequest',
              Message: `Campo no soportado en consulta con access_token=${secret}`
            })
          };
        }
        return {
          status: 200,
          statusText: 'OK',
          bodyText: JSON.stringify({
            Items: [
              {
                Id: 8801,
                Name: 'Task recuperada con fallback',
                EntityState: { Name: 'In Progress' },
                Project: { Id: 10, Name: 'Fiscal' }
              }
            ]
          })
        };
      })
    };

    const client = new TargetprocessClient(transport, {
      logger: { info: (m) => logs.push(m), error: (m) => logs.push(m) }
    });

    const items = await client.getViewActivities(
      'https://ptxit.tpondemand.com',
      secret,
      {
        id: 'virtual:tasks-list',
        name: 'Lista de Tasks',
        isFavorite: false,
        isRemoteFavorite: false,
        entityTypes: ['Task'],
        source: 'fallback-virtual'
      }
    );

    expect(requestedUrls[0]).not.toContain('Team[Id,Name],Feature[Id,Name]');
    expect(requestedUrls[0]).toContain('UserStory%5BId%2CName%2CFeature%5BId%2CName%5D%5D');
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(8801);
    expect(logs.join('\n')).toContain('Detalle HTTP 400');
    expect(logs.join('\n')).not.toContain(secret);
  });

  it('obtiene Tasks relacionadas ordenadas alfabéticamente al consultar detalle de Feature', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/v1/Features/200')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Id: 200,
              Name: 'Feature Principal',
              EntityState: { Name: 'En progreso' },
              Project: { Id: 10, Name: 'Fiscal' }
            })
          };
        }
        if (url.includes('/api/v1/Tasks')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                { Id: 2, Name: 'Z - Última task', EntityState: { Name: 'Open' } },
                { Id: 1, Name: 'A - Primera task', EntityState: { Name: 'In Progress' }, UserStory: { Id: 50, Name: 'US Base' } }
              ]
            })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(transport);
    const detail = await client.getActivityDetail('https://ptxit.tpondemand.com', 'valid-token', 'Feature', 200);

    expect(detail.relatedTasks.map((t) => t.title)).toEqual(['A - Primera task', 'Z - Última task']);
    expect(detail.relatedTasks[0].userStory?.id).toBe(50);
    expect(detail.comments).toEqual([]);
  });

  it('obtiene comentarios con nombre de autor y HTML sanitizado al consultar detalle de Task', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/v1/Tasks/161582')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Id: 161582,
              Name: 'T-F05-01-05 - Ajustes',
              EntityState: { Name: 'En progreso' }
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
                  Id: 901,
                  Description: '<p>Revisado en QA</p><script>alert(1)</script>',
                  CreateDate: '/Date(1700000000000-0600)/',
                  Owner: { Id: 7, FirstName: 'Laura', LastName: 'QA' }
                },
                {
                  Id: 902,
                  Description: '<p>Sin autor</p>',
                  Owner: null
                }
              ]
            })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(transport);
    const detail = await client.getActivityDetail('https://ptxit.tpondemand.com', 'valid-token', 'Task', 161582);

    expect(detail.comments).toHaveLength(2);
    expect(detail.comments[0].authorName).toBe('Laura QA');
    expect(detail.comments[0].sanitizedHtml).toContain('<p>Revisado en QA</p>');
    expect(detail.comments[0].sanitizedHtml).not.toMatch(/<script/i);
    expect(detail.comments[1].authorName).toBe('Usuario desconocido');
  });

  it('descarga avatar raster válido en base64 y rechaza SVG o orígenes externos', async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71]);
    const transport: HttpTransport = {
      get: vi.fn(),
      getBinary: vi.fn(async (url: string) => {
        if (url.includes('svg-avatar')) {
          return {
            status: 200,
            statusText: 'OK',
            contentType: 'image/svg+xml',
            data: new Uint8Array([60, 115, 118, 103])
          };
        }
        return {
          status: 200,
          statusText: 'OK',
          contentType: 'image/png',
          data: pngBytes
        };
      })
    };

    const client = new TargetprocessClient(transport);

    const valid = await client.getUserAvatarDataUri(
      'https://ptxit.tpondemand.com',
      'valid-token',
      42,
      '/avatar.ashx?UserId=42'
    );
    expect(valid).toMatch(/^data:image\/png;base64,/);

    const rejectedSvg = await client.getUserAvatarDataUri(
      'https://ptxit.tpondemand.com',
      'valid-token',
      42,
      '/svg-avatar'
    );
    expect(rejectedSvg).toBeUndefined();

    const rejectedOrigin = await client.getUserAvatarDataUri(
      'https://ptxit.tpondemand.com',
      'valid-token',
      42,
      'https://evil.example.com/avatar.png'
    );
    expect(rejectedOrigin).toBeUndefined();
  });

  it('consulta /api/v1/Times vía GET con sintaxis where parentizada y mapea registros de tiempo', async () => {
    const requestedUrls: string[] = [];
    const transport: HttpTransport = {
      get: vi.fn(async (url: string) => {
        requestedUrls.push(url);
        return {
          status: 200,
          statusText: 'OK',
          bodyText: JSON.stringify({
            Items: [
              {
                Id: 7001,
                Spent: 4,
                Remain: 2,
                Date: '/Date(1795392000000-0600)/',
                Assignable: {
                  Id: 142232,
                  Name: 'T-F05-02-04',
                  EntityType: { Name: 'Task' },
                  EntityState: { Name: 'En Pruebas' },
                  Project: { Id: 10, Name: 'Cancelación' }
                }
              }
            ]
          })
        };
      })
    };

    const client = new TargetprocessClient(transport);
    const entries = await client.getUserTimeEntries(
      'https://ptxit.tpondemand.com',
      'valid-token',
      42,
      '2026-11-23',
      '2026-11-29'
    );

    const parsedWhere = new URL(requestedUrls[0]).searchParams.get('where');
    expect(parsedWhere).toBe("(User.Id eq 42) and (Date gte '2026-11-22') and (Date lte '2026-11-30')");
    expect(entries).toHaveLength(1);
    expect(entries[0].spentHours).toBe(4);
    expect(entries[0].entityKind).toBe('Task');
    expect(entries[0].entityId).toBe(142232);
  });

  it('consulta Test Plans creados por el usuario (GET) junto con TestPlanRuns y sanitiza comentarios del tester', async () => {
    const transport: HttpTransport = {
      get: vi.fn(async (url: string): Promise<HttpResponse> => {
        if (url.includes('/api/v1/TestPlans')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 151113,
                  Name: 'F02. Solicitud de cancelación',
                  EntityState: { Name: 'Proceso' },
                  Project: { Id: 10, Name: 'Cancelación de cargos' },
                  LinkedAssignable: {
                    Id: 142120,
                    Name: 'F02. Solicitud',
                    EntityType: { Name: 'Feature' }
                  },
                  Assignments: { Items: [{ GeneralUser: { Id: 50, FullName: 'Orson Echave Castro' } }] }
                }
              ]
            })
          };
        }
        if (url.includes('/api/v1/TestPlanRuns')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 159836,
                  Name: 'Run 5',
                  EntityState: { Name: 'Terminado' },
                  TestPlan: { Id: 151113 },
                  PassedCount: 3,
                  FailedCount: 1,
                  BlockedCount: 0,
                  NotRunCount: 0,
                  BugsCount: 1
                }
              ]
            })
          };
        }
        if (url.includes('/api/v1/TestCaseRuns')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 7001,
                  Status: 'Failed',
                  Comment: '<p>Error en guía</p><script>alert(1)</script>',
                  TestCase: { Id: 151114, Name: 'Seleccionar múltiples guías' }
                }
              ]
            })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(transport);
    const plans = await client.getMyCreatedTestPlans('https://ptxit.tpondemand.com', 'valid-token', 42);
    expect(plans).toHaveLength(1);
    expect(plans[0].id).toBe(151113);
    expect(plans[0].passedCount).toBe(3);
    expect(plans[0].failedCount).toBe(1);
    expect(plans[0].linkedEntity?.id).toBe(142120);
    expect(plans[0].assignees[0].fullName).toBe('Orson Echave Castro');

    const details = await client.getTestPlanDetails(
      'https://ptxit.tpondemand.com',
      'valid-token',
      151113,
      159836
    );
    expect(details.caseRuns).toHaveLength(1);
    expect(details.caseRuns[0].status).toBe('Failed');
    expect(details.caseRuns[0].sanitizedCommentHtml).toContain('Error en guía');
    expect(details.caseRuns[0].sanitizedCommentHtml).not.toContain('<script>');
  });

  it('filtra EntityStates por Process.Id para Features y soporta detalle completo de Project con gráficas embebidas', async () => {
    const requestedUrls: string[] = [];
    const transport: HttpTransport = {
      get: vi.fn(async (url: string) => {
        requestedUrls.push(url);
        if (url.includes('/api/v1/Features/142211')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Id: 142211,
              Name: 'F05. Gestión y aprobación intermedia',
              EntityState: { Id: 88, Name: 'Implementación y Capacitación', Process: { Id: 7, Name: 'Proceso ES' } },
              Project: { Id: 141746, Name: 'Cancelación de cargos', Process: { Id: 7, Name: 'Proceso ES' } },
              Progress: 0.89,
              TimeSpent: 240,
              TimeRemain: 109
            })
          };
        }
        if (
          url.includes('/api/v1/EntityStates') &&
          (url.includes('Process.Id+eq+7') || url.includes('Process.Id%20eq%207'))
        ) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                { Id: 81, Name: 'Abierto', NumericPriority: 1, EntityType: { Name: 'Feature' } },
                { Id: 88, Name: 'Implementación y Capacitación', NumericPriority: 6, EntityType: { Name: 'Feature' } },
                { Id: 89, Name: 'Terminado', NumericPriority: 7, EntityType: { Name: 'Feature' } }
              ]
            })
          };
        }
        if (url.includes('/api/v1/Projects/141746')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Id: 141746,
              Name: 'Cancelación de cargos',
              Description: '<p>Proyecto principal</p>',
              EntityState: { Id: 50, Name: 'Pruebas QA', Process: { Id: 7 } },
              Progress: 0.75,
              TimeSpent: 500,
              TimeRemain: 120
            })
          };
        }
        if (url.includes('/api/v1/Tasks')) {
          return {
            status: 200,
            statusText: 'OK',
            bodyText: JSON.stringify({
              Items: [
                {
                  Id: 301,
                  Name: 'Tarea más pesada',
                  EntityState: { Name: 'En progreso' },
                  TimeSpent: 20,
                  TimeRemain: 4,
                  Progress: 0.83,
                  ModifyDate: '2026-12-03T10:00:00Z'
                },
                {
                  Id: 302,
                  Name: 'Tarea más reciente',
                  EntityState: { Name: 'En pruebas' },
                  TimeSpent: 5,
                  TimeRemain: 0,
                  Progress: 1,
                  ModifyDate: '2026-12-04T15:00:00Z'
                }
              ]
            })
          };
        }
        return { status: 200, statusText: 'OK', bodyText: JSON.stringify({ Items: [] }) };
      })
    };

    const client = new TargetprocessClient(transport);
    const featureDetail = await client.getActivityDetail(
      'https://ptxit.tpondemand.com',
      'valid-token',
      'Feature',
      142211
    );

    expect(featureDetail.stateId).toBe(88);
    expect(featureDetail.rawStage).toBe('Implementación y Capacitación');
    expect(featureDetail.processId).toBe(7);
    expect(featureDetail.availableStates?.some((s) => s.id === 88 && s.name === 'Implementación y Capacitación')).toBe(true);
    expect(
      requestedUrls.some((u) => u.includes('Process.Id+eq+7') || u.includes('Process.Id%20eq%207'))
    ).toBe(true);
    expect(featureDetail.entityCharts?.topByHours[0].id).toBe(301);
    expect(featureDetail.entityCharts?.recentlyWorked[0].id).toBe(302);

    const projectDetail = await client.getActivityDetail(
      'https://ptxit.tpondemand.com',
      'valid-token',
      'Project',
      141746
    );
    expect(projectDetail.kind).toBe('Project');
    expect(projectDetail.typeBadge).toBe('Project');
    expect(projectDetail.relatedTasks).toHaveLength(2);
    expect(projectDetail.entityCharts?.totalTasksAnalyzed).toBe(2);
  });
});
