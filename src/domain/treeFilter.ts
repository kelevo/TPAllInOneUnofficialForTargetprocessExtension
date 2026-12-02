import { TpWorkNode } from './models';
import { normalizeSearchToken } from './stageNormalizer';

function nodeMatchesQuery(node: TpWorkNode, normalizedQuery: string): boolean {
  const idPart = node.id !== undefined ? `#${node.id} ${node.id}` : '';
  const haystack = normalizeSearchToken(
    `${idPart} ${node.kind} ${node.title} ${node.state ?? ''}`
  );
  return haystack.includes(normalizedQuery);
}

/**
 * Filtra un árbol jerárquico `Proyecto > Feature > User Story > Tasks / Bugs`
 * preservando las ramas ancestro de cualquier nodo coincidente.
 */
export function filterWorkTree(nodes: readonly TpWorkNode[], rawQuery: string): TpWorkNode[] {
  const normalizedQuery = normalizeSearchToken(rawQuery);
  if (!normalizedQuery) {
    return [...nodes];
  }

  const filterRecursive = (list: readonly TpWorkNode[]): TpWorkNode[] => {
    const matched: TpWorkNode[] = [];

    for (const node of list) {
      if (nodeMatchesQuery(node, normalizedQuery)) {
        matched.push(node);
        continue;
      }

      if (node.children.length > 0) {
        const matchingChildren = filterRecursive(node.children);
        if (matchingChildren.length > 0) {
          matched.push({
            ...node,
            children: matchingChildren
          });
        }
      }
    }

    return matched;
  };

  return filterRecursive(nodes);
}

/**
 * Cuenta el total de nodos visibles en el árbol (incluyendo padres e hijos).
 */
export function countTreeNodes(nodes: readonly TpWorkNode[]): number {
  let total = 0;
  for (const node of nodes) {
    total += 1 + countTreeNodes(node.children);
  }
  return total;
}
