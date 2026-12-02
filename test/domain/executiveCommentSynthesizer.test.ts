import { describe, expect, it } from 'vitest';
import {
  buildCustomFieldPrompt,
  buildExecutiveCommentPrompt,
  synthesizeCustomFieldFallback,
  synthesizeExecutiveCommentFallback
} from '../../src/domain/executiveCommentSynthesizer';

describe('executiveCommentSynthesizer', () => {
  it('genera prompt ejecutivo no técnico y fallback entendible para directivos a partir de título, comentarios y Git', () => {
    const context = {
      entityId: 142121,
      entityKind: 'Feature',
      title: 'Cancelación de cargos por excedente',
      stage: 'En Pruebas',
      descriptionText: '<p>Permitir validar solicitudes de cancelación por sucursal aprobadora.</p>',
      recentComments: ['<p>Se ajustaron criterios de validación con negocio.</p>'],
      gitCommits: [
        'feat(cancelaciones): habilitar validación por sucursal aprobadora',
        'fix(ui): corregir mensaje de confirmación en solicitud'
      ]
    };

    const prompt = buildExecutiveCommentPrompt(context);
    expect(prompt).toContain('directivos y personas no técnicas');
    expect(prompt).toContain('Cancelación de cargos por excedente');
    expect(prompt).toContain('Habilitar validación por sucursal aprobadora');

    const fallback = synthesizeExecutiveCommentFallback(context);
    expect(fallback).toContain('Cancelación de cargos por excedente');
    expect(fallback).toContain('Habilitar validación por sucursal aprobadora');
    expect(fallback).not.toContain('feat(');
    expect(fallback).not.toContain('<p>');

    const statusPrompt = buildCustomFieldPrompt(context, 'Comentarios Estatus');
    expect(statusPrompt).toContain('COMENTARIO DE ESTATUS');
    const statusText = synthesizeCustomFieldFallback(context, 'Comentarios Estatus');
    expect(statusText).toContain('En Pruebas');

    const objectivePrompt = buildCustomFieldPrompt(context, 'Objetivo');
    expect(objectivePrompt).toContain('OBJETIVO');
    const objectiveText = synthesizeCustomFieldFallback(context, 'Objetivo');
    expect(objectiveText).toContain('Cancelación de cargos por excedente');
  });
});
