"use client";

import "@xyflow/react/dist/style.css";

import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo } from "react";
import { useTheme } from "@/src/context/ThemeContext";
import type {
  GraphEdge,
  GraphEdgeType,
  GraphNode,
  GraphNodeLabel,
} from "@/src/types/chronograph";

export interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  highlightedNodeId?: string | null;
  selectedCitationId?: string | null;
  onSelectNode?: (nodeId: string | null) => void;
  onSelectCitation?: (recordId: string | null) => void;
}

interface ForensicNodeData extends Record<string, unknown> {
  label: GraphNodeLabel;
  title: string;
  timestamp?: string | null;
  url?: string | null;
  isHighlighted: boolean;
  isDimmed: boolean;
}

type ForensicFlowNode = Node<ForensicNodeData, "forensic">;

const NODE_STYLE_MAP: Record<
  GraphNodeLabel,
  {
    badge: string;
    accentColor: string;
    ringClass: string;
    dotClass: string;
    layer: number;
  }
> = {
  Person: {
    badge: "border-sky-500/40 bg-sky-500/15 text-sky-600 dark:text-sky-300",
    accentColor: "#0ea5e9",
    ringClass: "border-sky-500/50",
    dotClass: "bg-sky-500",
    layer: 0,
  },
  Ticket: {
    badge: "border-blue-500/40 bg-blue-500/15 text-blue-600 dark:text-blue-300",
    accentColor: "#3b82f6",
    ringClass: "border-blue-500/50",
    dotClass: "bg-blue-500",
    layer: 1,
  },
  Technology: {
    badge:
      "border-purple-500/40 bg-purple-500/15 text-purple-600 dark:text-purple-300",
    accentColor: "#a855f7",
    ringClass: "border-purple-500/50",
    dotClass: "bg-purple-500",
    layer: 1,
  },
  Decision: {
    badge:
      "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300",
    accentColor: "#f59e0b",
    ringClass: "border-amber-500/50",
    dotClass: "bg-amber-500",
    layer: 2,
  },
  Commit: {
    badge:
      "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    accentColor: "#10b981",
    ringClass: "border-emerald-500/50",
    dotClass: "bg-emerald-500",
    layer: 2,
  },
};

const EDGE_STYLE_MAP: Record<
  GraphEdgeType,
  { color: string; dashed: boolean; shortLabel: string }
> = {
  ADVOCATED_FOR: {
    color: "#10b981",
    dashed: false,
    shortLabel: "ADVOCATED_FOR",
  },
  ARGUED_AGAINST: {
    color: "#f43f5e",
    dashed: true,
    shortLabel: "ARGUED_AGAINST",
  },
  COMMITTED_CODE: {
    color: "#0ea5e9",
    dashed: false,
    shortLabel: "COMMITTED_CODE",
  },
};

function ForensicGraphNode({ data }: NodeProps<ForensicFlowNode>) {
  const meta = NODE_STYLE_MAP[data.label];
  const shortDate = data.timestamp ? data.timestamp.slice(0, 10) : null;

  return (
    <div
      className={`min-w-[200px] max-w-[232px] rounded-xl border bg-surface px-3 py-2.5 shadow-sm transition-all ${
        data.isHighlighted
          ? "border-accent ring-2 ring-accent/45 shadow-md"
          : `${meta.ringClass} hover:border-accent/60`
      } ${data.isDimmed ? "opacity-45" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-surface !bg-accent"
      />

      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${meta.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
          {data.label}
        </span>
        {shortDate && (
          <span className="font-mono text-[10px] text-ink-muted">
            {shortDate}
          </span>
        )}
      </div>

      <p className="mt-1.5 text-xs font-semibold leading-snug text-ink">
        {data.title}
      </p>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-surface !bg-accent"
      />
    </div>
  );
}

const NODE_TYPES = {
  forensic: ForensicGraphNode,
};

function computeLayeredForceLayout(
  graphNodes: GraphNode[],
  graphEdges: GraphEdge[]
): Record<string, { x: number; y: number }> {
  const columns: Record<number, GraphNode[]> = { 0: [], 1: [], 2: [] };

  for (const node of graphNodes) {
    const layer = NODE_STYLE_MAP[node.label]?.layer ?? 1;
    columns[layer].push(node);
  }

  for (const layerKey of [0, 1, 2]) {
    columns[layerKey].sort((a, b) => {
      const timeA = a.timestamp ? Date.parse(a.timestamp) : 0;
      const timeB = b.timestamp ? Date.parse(b.timestamp) : 0;
      if (timeA !== timeB) return timeA - timeB;
      return a.name.localeCompare(b.name);
    });
  }

  const positions: Record<string, { x: number; y: number }> = {};
  const xStep = 310;
  const yStep = 114;

  for (const layerKey of [0, 1, 2]) {
    const col = columns[layerKey];
    const startY = -((col.length - 1) * yStep) / 2;
    col.forEach((node, idx) => {
      positions[node.id] = {
        x: layerKey * xStep,
        y: startY + idx * yStep,
      };
    });
  }

  // Lightweight vertical barycenter + repulsion relaxation so connected nodes align cleanly.
  const neighbors = new Map<string, string[]>();
  for (const node of graphNodes) {
    neighbors.set(node.id, []);
  }
  for (const edge of graphEdges) {
    neighbors.get(edge.source)?.push(edge.target);
    neighbors.get(edge.target)?.push(edge.source);
  }

  for (let iter = 0; iter < 24; iter++) {
    for (const layerKey of [1, 2, 0]) {
      const col = columns[layerKey];
      if (col.length <= 1) continue;

      for (const node of col) {
        const linked = neighbors.get(node.id) ?? [];
        if (linked.length === 0) continue;
        let avgY = 0;
        let count = 0;
        for (const neighborId of linked) {
          const pos = positions[neighborId];
          if (pos) {
            avgY += pos.y;
            count += 1;
          }
        }
        if (count > 0) {
          positions[node.id].y = positions[node.id].y * 0.65 + (avgY / count) * 0.35;
        }
      }

      col.sort((a, b) => positions[a.id].y - positions[b.id].y);
      for (let i = 1; i < col.length; i++) {
        const prev = positions[col[i - 1].id];
        const curr = positions[col[i].id];
        if (curr.y - prev.y < yStep) {
          curr.y = prev.y + yStep;
        }
      }

      const mid = (positions[col[0].id].y + positions[col[col.length - 1].id].y) / 2;
      for (const node of col) {
        positions[node.id].y -= mid;
      }
    }
  }

  return positions;
}

function GraphCanvasInner({
  nodes,
  edges,
  highlightedNodeId,
  selectedCitationId,
  onSelectNode,
  onSelectCitation,
}: GraphCanvasProps) {
  const { isDark } = useTheme();
  const { fitView } = useReactFlow();

  const layoutPositions = useMemo(
    () => computeLayeredForceLayout(nodes, edges),
    [nodes, edges]
  );

  const flowNodes = useMemo<ForensicFlowNode[]>(() => {
    const hasHighlight = Boolean(highlightedNodeId);
    const connectedToHighlight = new Set<string>();
    if (highlightedNodeId) {
      connectedToHighlight.add(highlightedNodeId);
      for (const edge of edges) {
        if (edge.source === highlightedNodeId) {
          connectedToHighlight.add(edge.target);
        } else if (edge.target === highlightedNodeId) {
          connectedToHighlight.add(edge.source);
        }
      }
    }

    return nodes.map((node) => ({
      id: node.id,
      type: "forensic",
      position: layoutPositions[node.id] ?? { x: 0, y: 0 },
      data: {
        label: node.label,
        title: node.name,
        timestamp: node.timestamp,
        url: node.url,
        isHighlighted: highlightedNodeId === node.id,
        isDimmed: hasHighlight && !connectedToHighlight.has(node.id),
      },
    }));
  }, [nodes, edges, layoutPositions, highlightedNodeId]);

  const flowEdges = useMemo<Edge[]>(() => {
    const hasCitationFocus = Boolean(selectedCitationId);
    const hasNodeFocus = Boolean(highlightedNodeId);

    return edges.map((edge, idx) => {
      const styleMeta = EDGE_STYLE_MAP[edge.type];
      const matchesCitation =
        hasCitationFocus && edge.source_record_id === selectedCitationId;
      const matchesNode =
        hasNodeFocus &&
        (edge.source === highlightedNodeId || edge.target === highlightedNodeId);
      const isEmphasized = matchesCitation || matchesNode;
      const isDimmed =
        (hasCitationFocus || hasNodeFocus) && !isEmphasized;
      const shortMonth = edge.timestamp ? edge.timestamp.slice(0, 7) : null;

      return {
        id: edge.id ?? `edge-${edge.source}-${edge.target}-${idx}`,
        source: edge.source,
        target: edge.target,
        label: shortMonth
          ? `${styleMeta.shortLabel} · ${shortMonth}`
          : styleMeta.shortLabel,
        animated: isEmphasized,
        data: {
          source_record_id: edge.source_record_id ?? null,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: styleMeta.color,
          width: 16,
          height: 16,
        },
        style: {
          stroke: styleMeta.color,
          strokeWidth: isEmphasized ? 2.6 : 1.5,
          strokeDasharray: styleMeta.dashed ? "6 4" : undefined,
          opacity: isDimmed ? 0.25 : 0.92,
        },
        labelStyle: {
          fontSize: 9,
          fontWeight: 600,
          fontFamily: "var(--font-jetbrains-mono), monospace",
          fill: isDark ? "#cbd5e1" : "#1e293b",
          opacity: isDimmed ? 0.35 : 1,
        },
        labelBgStyle: {
          fill: isDark ? "#0d1424" : "#ffffff",
          fillOpacity: 0.9,
        },
        labelBgPadding: [4, 2] as [number, number],
        labelBgBorderRadius: 4,
      };
    });
  }, [edges, highlightedNodeId, selectedCitationId, isDark]);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(flowNodes);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState(flowEdges);

  useEffect(() => {
    setRfNodes(flowNodes);
  }, [flowNodes, setRfNodes]);

  useEffect(() => {
    setRfEdges(flowEdges);
  }, [flowEdges, setRfEdges]);

  useEffect(() => {
    if (nodes.length === 0) return;
    const frame = requestAnimationFrame(() => {
      void fitView({ duration: 300, padding: 0.18 });
    });
    return () => cancelAnimationFrame(frame);
  }, [nodes, edges, fitView]);

  const handleFitView = useCallback(() => {
    void fitView({ duration: 300, padding: 0.18 });
  }, [fitView]);

  const handleResetLayout = useCallback(() => {
    setRfNodes(flowNodes);
    const frame = requestAnimationFrame(() => {
      void fitView({ duration: 300, padding: 0.18 });
    });
    return () => cancelAnimationFrame(frame);
  }, [flowNodes, setRfNodes, fitView]);

  if (nodes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-xl border border-dashed border-line-strong bg-surface/80 p-6 backdrop-blur-xs">
          <span className="rounded-full border border-line bg-surface-elevated px-3 py-1 font-mono text-[11px] text-accent">
            Temporal Subgraph Canvas
          </span>
          <p className="mt-3 text-sm text-ink-muted">
            Submit a forensic question on the left to inspect Person,
            Technology, Decision, Ticket, and Commit relationships.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[360px] w-full flex-1">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={NODE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_event, node) =>
          onSelectNode?.(highlightedNodeId === node.id ? null : node.id)
        }
        onEdgeClick={(_event, edge) => {
          const recordId =
            typeof edge.data?.source_record_id === "string"
              ? edge.data.source_record_id
              : null;
          if (recordId) {
            onSelectCitation?.(
              selectedCitationId === recordId ? null : recordId
            );
          }
        }}
        onPaneClick={() => onSelectNode?.(null)}
        colorMode={isDark ? "dark" : "light"}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.35}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color={isDark ? "rgba(148, 163, 184, 0.18)" : "rgba(15, 23, 42, 0.14)"}
        />

        <Controls
          showInteractive={false}
          className="!border-line !bg-surface !shadow-sm"
        />

        <MiniMap
          zoomable
          pannable
          nodeColor={(node) => {
            const label = (node.data as ForensicNodeData | undefined)?.label;
            return label ? NODE_STYLE_MAP[label].accentColor : "#0ea5e9";
          }}
          className="!rounded-lg !border !border-line !bg-surface/90 !shadow-sm"
          maskColor={
            isDark ? "rgba(7, 11, 20, 0.65)" : "rgba(248, 250, 252, 0.65)"
          }
        />

        <Panel position="top-right" className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFitView}
            className="rounded-lg border border-line bg-surface/95 px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary shadow-xs backdrop-blur-xs transition-colors hover:border-accent/50 hover:text-accent"
          >
            Fit View
          </button>
          <button
            type="button"
            onClick={handleResetLayout}
            className="rounded-lg border border-line bg-surface/95 px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary shadow-xs backdrop-blur-xs transition-colors hover:border-accent/50 hover:text-accent"
          >
            Re-layout
          </button>
        </Panel>

        <Panel
          position="bottom-left"
          className="hidden max-w-xs rounded-lg border border-line bg-surface/90 px-2.5 py-2 text-[10px] backdrop-blur-xs sm:block"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-ink-muted">
            {(Object.keys(NODE_STYLE_MAP) as GraphNodeLabel[]).map((label) => (
              <span key={label} className="inline-flex items-center gap-1">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${NODE_STYLE_MAP[label].dotClass}`}
                />
                {label}
              </span>
            ))}
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}

export function GraphCanvas(props: GraphCanvasProps) {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
