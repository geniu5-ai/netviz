import { memo, useEffect, useState } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useFlowStore, type ColumnNode } from "@/store/flow-store";
import { cn } from "@/lib/utils";

const HANDLES: { pos: Position; key: string; cls: string }[] = [
  { pos: Position.Top, key: "top", cls: "!left-1/2 !-top-1.5 !-translate-x-1/2" },
  { pos: Position.Right, key: "right", cls: "!top-1/2 !-right-1.5 !-translate-y-1/2" },
  { pos: Position.Bottom, key: "bottom", cls: "!left-1/2 !-bottom-1.5 !-translate-x-1/2" },
  { pos: Position.Left, key: "left", cls: "!top-1/2 !-left-1.5 !-translate-y-1/2" },
];

function ColumnNodeComponent({ id, data, selected }: NodeProps<ColumnNode>) {
  const title = data.name ?? "Coluna";
  const updateNodeData = useFlowStore((s) => s.updateNodeData);
  const count = useFlowStore(
    (s) => s.nodes.filter((n) => n.parentId === id).length
  );
  const lanes = useFlowStore(
    (s) => s.nodes.filter((n) => n.parentId === id && n.type === "column").length
  );
  const addLane = useFlowStore((s) => s.addLane);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);

  useEffect(() => {
    if (!editing) setDraft(title);
  }, [title, editing]);

  const commit = () => {
    setEditing(false);
    const t = draft.trim() || "Coluna";
    if (t !== title) updateNodeData(id, { name: t });
  };

  return (
    <div
      className={cn(
        "relative h-full w-full rounded-2xl border bg-sky-500/[0.035] shadow-sm transition-colors",
        selected ? "border-sky-400 ring-2 ring-sky-400/30" : "border-sky-500/35"
      )}
    >
      <div className="flex h-11 items-center justify-between gap-2 border-b border-sky-500/20 px-3">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(title);
                setEditing(false);
              }
            }}
            className="nodrag min-w-0 flex-1 rounded bg-transparent text-sm font-semibold text-foreground outline-none ring-1 ring-ring"
          />
        ) : (
          <span
            onDoubleClick={() => setEditing(true)}
            className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
            title="Duplo clique para editar o nome"
          >
            {title}
          </span>
        )}
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="nodrag shrink-0 rounded px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-500/15"
          title="Editar nome"
        >
          ✎
        </button>
        {lanes > 0 && (
          <button
            type="button"
            onClick={() => addLane(id)}
            className="nodrag shrink-0 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/30"
            title="Adicionar coluna ao lado"
          >
            + coluna
          </button>
        )}
        <span className="shrink-0 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium tabular-nums text-sky-300">
          {lanes > 0 ? lanes : count}
        </span>
      </div>
      {HANDLES.map((h) => (
        <Handle
          key={h.key}
          id={h.key}
          type="source"
          position={h.pos}
          className={cn(
            "!h-3 !w-3 !rounded-full !border-2 !border-sky-400 !bg-background",
            h.cls
          )}
        />
      ))}
    </div>
  );
}

export const ColumnNodeView = memo(ColumnNodeComponent);
