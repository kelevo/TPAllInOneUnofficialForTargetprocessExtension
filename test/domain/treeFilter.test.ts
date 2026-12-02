import { describe, expect, it } from 'vitest';
import { TpWorkNode } from '../../src/domain/models';
import { countTreeNodes, filterWorkTree } from '../../src/domain/treeFilter';

const sampleTree: TpWorkNode[] = [
  {
    key: 'project:10',
    kind: 'Project',
    id: 10,
    title: 'Plataforma Fiscal',
    children: [
      {
        key: 'project:10|feature:200',
        kind: 'Feature',
        id: 200,
        title: 'Facturación Electrónica',
        state: 'In Progress',
        children: [
          {
            key: 'project:10|feature:200|us:142121',
            kind: 'UserStory',
            id: 142121,
            title: 'Generar XML timbrado',
            state: 'En pruebas',
            children: [
              {
                key: 'project:10|feature:200|us:142121|task:5001',
                kind: 'Task',
                id: 5001,
                title: 'Validar sello digital',
                state: 'To Do',
                children: []
              }
            ]
          }
        ]
      }
    ]
  },
  {
    key: 'project:20',
    kind: 'Project',
    id: 20,
    title: 'Portal Admon',
    children: []
  }
];

describe('treeFilter', () => {
  it('retorna el árbol completo cuando la búsqueda está vacía', () => {
    const filtered = filterWorkTree(sampleTree, '   ');
    expect(filtered).toHaveLength(2);
    expect(countTreeNodes(filtered)).toBe(5);
  });

  it('filtra por #ID o palabra clave insensible a acentos preservando ramas padre', () => {
    const byId = filterWorkTree(sampleTree, '#5001');
    expect(byId).toHaveLength(1);
    expect(byId[0].id).toBe(10);
    expect(byId[0].children[0].id).toBe(200);
    expect(byId[0].children[0].children[0].id).toBe(142121);
    expect(byId[0].children[0].children[0].children[0].id).toBe(5001);

    const byAccent = filterWorkTree(sampleTree, 'facturacion');
    expect(byAccent).toHaveLength(1);
    expect(byAccent[0].children[0].id).toBe(200);
    // Al coincidir un padre, conserva su subárbol completo
    expect(byAccent[0].children[0].children[0].children).toHaveLength(1);
  });

  it('devuelve arreglo vacío cuando no existen coincidencias', () => {
    expect(filterWorkTree(sampleTree, 'inexistente-xyz')).toEqual([]);
    expect(countTreeNodes([])).toBe(0);
  });
});
