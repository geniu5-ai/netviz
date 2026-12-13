import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Circle,
  Hand,
  Minus,
  Plus,
  Pointer,
  Shapes,
  Square,
  Type,
} from "@/ui/icons";
import { useReactFlow, useStore } from "@xyflow/react";
import { useFlowStore } from "@/store/flow-store";
import { BlocksFlyout } from "./blocks-flyout";
import { cn } from "@/lib/utils";

export type CanvasTool =
  | "select"
  | "hand"
  | "rect"
  | "circle"
  | "line"
  | "text";

const TOOLS: {
  id: CanvasTool;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}[] = [
  { id: "select", icon: Pointer, title: "Select (V)" },
  { id: "hand", icon: Hand, title: "Hand (H)" },
  { id: "rect", icon: Square, title: "Rectangle (R)" },
  { id: "circle", icon: Circle, title: "Circle (O)" },
  { id: "line", icon: ArrowRight, title: "Line (L)" },
  { id: "text", icon: Type, title: "Text (T)" },
];

const TOOL_KEYS: Record<string, CanvasTool> = {
  v: "select",
  h: "hand",
  r: "rect",
  o: "circle",
  l: "line",
  t: "text",
};

function IconButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {children}
    </button>
  );
}

const svgProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function UndoIcon() {
  return (
    <svg {...svgProps}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg {...svgProps}>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </svg>
  );
}

export function CanvasToolbar({
  tool,
  onToolChange,
}: {
  tool: CanvasTool;
  onToolChange: (t: CanvasTool) => void;
}) {
  const [blocksOpen, setBlocksOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const nodes = useFlowStore((s) => s.nodes);
  const selectNodes = useFlowStore((s) => s.selectNodes);
  const rootRef = useRef<HTMLDivElement>(null);
  const { fitView, zoomTo, zoomIn, zoomOut, screenToFlowPosition } = useReactFlow();
  const addColumn = useFlowStore((s) => s.addColumn);
  const zoom = useStore((s) => s.transform[2]);

  useEffect(() => {
    if (!blocksOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setBlocksOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBlocksOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [blocksOpen]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      )
        return;
      if ((e.metaKey || e.ctrlKey) && e.code === "Digit0") {
        e.preventDefault();
        zoomTo(1, { duration: 200 });
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.shiftKey && e.code === "Digit1") {
        e.preventDefault();
        fitView({ padding: 0.4, duration: 200 });
        return;
      }
      const k = e.key.toLowerCase();
      if (TOOL_KEYS[k]) onToolChange(TOOL_KEYS[k]);
      else if (k === "b") setBlocksOpen((o) => !o);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onToolChange, fitView, zoomTo]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2"
    >
      {blocksOpen && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2">
          <BlocksFlyout onAdded={() => setBlocksOpen(false)} />
        </div>
      )}
      {listOpen && (
        <div className="pointer-events-auto absolute bottom-full left-1/2 mb-2 flex max-h-[60vh] w-[30rem] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-border/60 bg-popover shadow-xl">
          <div className="flex items-center justify-between border-b border-border/60 px-3 py-2 text-xs font-semibold">
            <span>Itens do canvas ({nodes.length})</span>
            <button
              type="button"
              onClick={() => setListOpen(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Fechar lista"
            >
              ×
            </button>
          </div>
          <div className="overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-popover text-muted-foreground">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Nome</th>
                  <th className="px-3 py-1.5 font-medium">Texto</th>
                  <th className="px-3 py-1.5 font-medium">X</th>
                  <th className="px-3 py-1.5 font-medium">Y</th>
                </tr>
              </thead>
              <tbody>
                {nodes.map((n) => {
                  const d = n.data as Record<string, unknown>;
                  const nome = String(d.label ?? d.text ?? n.id);
                  const texto = String(d.subtitle ?? d.text ?? "");
                  return (
                    <tr
                      key={n.id}
                      onClick={() => {
                        selectNodes([n.id]);
                        fitView({ nodes: [{ id: n.id }], duration: 300, padding: 0.6 });
                      }}
                      className="cursor-pointer border-t border-border/40 hover:bg-muted"
                    >
                      <td className="px-3 py-1.5 text-foreground">{nome}</td>
                      <td className="max-w-[14rem] truncate px-3 py-1.5 text-muted-foreground">
                        {texto.split("\n")[0]}
                      </td>
                      <td className="px-3 py-1.5 tabular-nums">{Math.round(n.position.x)}</td>
                      <td className="px-3 py-1.5 tabular-nums">{Math.round(n.position.y)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-border/60 bg-popover p-1 shadow-xl">
        <IconButton
          title="Desfazer"
          onClick={() => useFlowStore.temporal.getState().undo()}
        >
          <UndoIcon />
        </IconButton>
        <IconButton
          title="Refazer"
          onClick={() => useFlowStore.temporal.getState().redo()}
        >
          <RedoIcon />
        </IconButton>
        <div className="mx-1 h-5 w-px bg-border" />
        {TOOLS.map((t) => {
          const Ic = t.icon;
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onToolChange(t.id)}
              title={t.title}
              aria-label={t.title}
              aria-pressed={active}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Ic className="h-4 w-4" />
            </button>
          );
        })}
        <div className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onClick={() => setBlocksOpen((o) => !o)}
          title="Blocks (B)"
          aria-label="Blocks (B)"
          aria-pressed={blocksOpen}
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
            blocksOpen
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Shapes className="h-4 w-4" />
        </button>
        <div className="mx-1 h-5 w-px bg-border" />
        <IconButton
          title="Listar todos os itens"
          onClick={() => setListOpen((o) => !o)}
        >
          <svg {...svgProps}>
            <path d="M8 6h13M8 12h13M8 18h13" />
            <path d="M3 6h.01M3 12h.01M3 18h.01" />
          </svg>
        </IconButton>
        <IconButton
          title="Adicionar coluna (agrupa cards em sequência)"
          onClick={() =>
            addColumn(
              screenToFlowPosition({
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 120,
              })
            )
          }
        >
          <svg {...svgProps}>
            <rect x="5" y="3" width="14" height="18" rx="2" />
            <path d="M5 9h14M5 15h14" />
          </svg>
        </IconButton>
        <IconButton
          title="Ajustar todos os cards à tela"
          onClick={() =>
            fitView({ padding: 0.08, duration: 300, includeHiddenNodes: false })
          }
        >
          <svg {...svgProps}>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </IconButton>
        <div className="mx-1 h-5 w-px bg-border" />
        <IconButton
          title="Diminuir zoom"
          onClick={() => zoomOut({ duration: 150 })}
        >
          <Minus className="h-4 w-4" />
        </IconButton>
        <button
          type="button"
          title="Ajustar à tela"
          onClick={() => fitView({ padding: 0.4, duration: 200 })}
          className="h-8 min-w-[3.25rem] rounded-lg px-1 text-xs tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {Math.round(zoom * 100)}%
        </button>
        <IconButton
          title="Aumentar zoom"
          onClick={() => zoomIn({ duration: 150 })}
        >
          <Plus className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  );
}
