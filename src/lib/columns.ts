// Colunas (containers) com cards dentro, empilhados e ligados em sequência.
// Dois níveis: um grupo (coluna que contém colunas) e as colunas-faixa dentro dele,
// que contêm os cards. Setas automáticas: dentro de cada faixa (de cima para baixo)
// e entre faixas vizinhas (último card de uma -> primeiro card da próxima).
import { MarkerType, type Edge } from "@xyflow/react";

export const COL_HEADER = 44;
export const COL_PAD = 16;
export const COL_GAP = 24;
export const LANE_GAP = 20;
export const CHILD_W = 220;
export const CHILD_H = 72;
const COL_MIN_H = 140;

type N = {
  id: string;
  type?: string;
  parentId?: string;
  extent?: unknown;
  position: { x: number; y: number };
  style?: any;
  data?: unknown;
};

const byIdOf = <T extends N>(nodes: T[]) =>
  new Map(nodes.map((n) => [n.id, n] as const));

export function absPos<T extends N>(n: T, byId: Map<string, T>) {
  let x = n.position.x;
  let y = n.position.y;
  let p = n.parentId;
  while (p) {
    const par = byId.get(p);
    if (!par) break;
    x += par.position.x;
    y += par.position.y;
    p = par.parentId;
  }
  return { x, y };
}

// Tira o vínculo com a coluna e devolve a posição absoluta.
export function detachNodeNodes<T extends N>(nodes: T[], ids: string[]): T[] {
  const targets = new Set(ids);
  const byId = byIdOf(nodes);
  return nodes.map((n) => {
    if (!targets.has(n.id) || !n.parentId) return n;
    const a = absPos(n, byId);
    const { parentId: _p, extent: _e, ...rest } = n;
    void _p;
    void _e;
    return { ...rest, position: a } as T;
  });
}

// Põe o nó dentro da coluna (posição relativa; a ordem vem do layout).
export function attachNodeToColumnNodes<T extends N>(
  nodes: T[],
  nodeId: string,
  columnId: string
): T[] {
  const byId = byIdOf(nodes);
  const child = byId.get(nodeId);
  const col = byId.get(columnId);
  if (!child || !col || child.id === col.id) return nodes;
  const a = absPos(child, byId);
  const c = absPos(col, byId);
  return nodes.map((n) =>
    n.id === nodeId
      ? ({
          ...n,
          parentId: columnId,
          
          position: { x: a.x - c.x, y: a.y - c.y },
        } as T)
      : n
  );
}

const arrow = () => ({
  type: MarkerType.ArrowClosed,
  width: 18,
  height: 18,
  color: "#94a3b8",
});

export function layoutColumns<T extends N, E extends Edge>(
  nodes: T[],
  edges: E[]
): { nodes: T[]; edges: E[] } {
  const isCol = (n: N) => n.type === "column";
  const isAuto = (e: E) =>
    !!(e.data as { autoColumn?: string } | undefined)?.autoColumn;
  if (!nodes.some(isCol) && !edges.some(isAuto)) return { nodes, edges };

  const kidsOf = (id: string) =>
    nodes.filter((n) => n.parentId === id).sort((a, b) => a.position.y - b.position.y);
  const cols = nodes.filter(isCol);
  const isGroup = (c: T) => nodes.some((n) => n.parentId === c.id && isCol(n));

  const pos = new Map<string, { x: number; y: number }>();
  const size = new Map<string, { w: number; h: number }>();
  const autoEdges: E[] = [];

  // 1) Faixas (colunas com cards): cards empilhados, ligados em sequência.
  const laneCards = new Map<string, T[]>();
  for (const lane of cols.filter((c) => !isGroup(c))) {
    const kids = kidsOf(lane.id).filter((k) => !isCol(k));
    laneCards.set(lane.id, kids);
    kids.forEach((k, i) =>
      pos.set(k.id, {
        x: COL_PAD,
        y: COL_HEADER + COL_PAD + i * (CHILD_H + COL_GAP),
      })
    );
    size.set(lane.id, {
      w: CHILD_W + COL_PAD * 2,
      h: Math.max(
        COL_MIN_H,
        COL_HEADER +
          COL_PAD * 2 +
          kids.length * CHILD_H +
          Math.max(0, kids.length - 1) * COL_GAP
      ),
    });
    for (let i = 0; i < kids.length - 1; i++) {
      autoEdges.push({
        id: `auto-${kids[i].id}-${kids[i + 1].id}`,
        source: kids[i].id,
        target: kids[i + 1].id,
        sourceHandle: "bottom",
        targetHandle: "top",
        type: "labeled",
        markerEnd: arrow(),
        data: { autoColumn: lane.id },
      } as unknown as E);
    }
  }

  // 2) Grupos (colunas que contêm faixas): faixas lado a lado, setas entre elas.
  for (const g of cols.filter(isGroup)) {
    const lanes = nodes
      .filter((n) => n.parentId === g.id && isCol(n))
      .sort((a, b) => a.position.x - b.position.x);
    let x = COL_PAD;
    let maxH = COL_MIN_H - COL_HEADER - COL_PAD * 2;
    lanes.forEach((ln, j) => {
      const s = size.get(ln.id) ?? { w: CHILD_W + COL_PAD * 2, h: COL_MIN_H };
      pos.set(ln.id, { x, y: COL_HEADER + COL_PAD });
      x += s.w + LANE_GAP;
      maxH = Math.max(maxH, s.h);
      const next = lanes[j + 1];
      if (next) {
        const a = laneCards.get(ln.id) ?? [];
        const b = laneCards.get(next.id) ?? [];
        if (a.length && b.length) {
          autoEdges.push({
            id: `auto-x-${a[a.length - 1].id}-${b[0].id}`,
            source: a[a.length - 1].id,
            target: b[0].id,
            sourceHandle: "right",
            targetHandle: "left",
            type: "labeled",
            markerEnd: arrow(),
            data: { autoColumn: g.id },
          } as unknown as E);
        }
      }
    });
    size.set(g.id, {
      w: Math.max(CHILD_W + COL_PAD * 2, x - LANE_GAP + COL_PAD),
      h: COL_HEADER + COL_PAD + maxH + COL_PAD,
    });
  }

  const laidOut = nodes.map((n) => {
    if (isCol(n)) {
      const s = size.get(n.id);
      const p = pos.get(n.id);
      return {
        ...n,
        ...(p ? { position: p } : {}),
        
        style: { ...n.style, ...(s ? { width: s.w, height: s.h } : {}) },
      } as T;
    }
    const p = n.parentId ? pos.get(n.id) : undefined;
    if (p) {
      return {
        ...n,
        position: p,
        
        style: { ...n.style, width: CHILD_W, height: CHILD_H },
      } as T;
    }
    return n;
  });

  // Pai sempre antes do filho: grupos/colunas de topo primeiro, depois faixas, depois cards.
  const depth = (n: T): number => {
    if (!isCol(n)) return 2;
    return n.parentId ? 1 : 0;
  };
  const ordered = [...laidOut].sort((a, b) => depth(a) - depth(b));
  return {
    nodes: ordered,
    edges: [...edges.filter((e) => !isAuto(e)), ...autoEdges],
  };
}
