"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DatasetMode, SessionStatus } from "@/src/components/Navbar";
import {
  MOCK_ASK_RESPONSE,
  PLANTED_FORENSICS_QUESTION,
} from "@/src/data/mockForensicsData";
import type {
  AskRequest,
  AskResponse,
  Citation,
  GraphEdge,
  GraphNode,
} from "@/src/types/chronograph";

export type ChatMessageRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: string;
  citations?: Citation[];
  confidence?: number;
  cypher_query?: string | null;
}

export interface SubgraphState {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface UseChronoSessionOptions {
  initialSessionId?: string;
  initialDatasetMode?: DatasetMode;
  apiBaseUrl?: string;
  seedMockConversation?: boolean;
}

export interface UseChronoSessionReturn {
  session_id: string;
  sessionStatus: SessionStatus;
  datasetMode: DatasetMode;
  setDatasetMode: (mode: DatasetMode) => void;
  toggleDatasetMode: () => void;
  messages: ChatMessage[];
  subgraph: SubgraphState;
  citations: Citation[];
  selectedCitationId: string | null;
  highlightedNodeId: string | null;
  cypherQuery: string | null;
  confidence: number | null;
  isLoading: boolean;
  isStreaming: boolean;
  error: string | null;
  submitQuestion: (
    question: string,
    overrides?: Omit<AskRequest, "question" | "session_id">
  ) => Promise<void>;
  selectCitation: (recordId: string | null) => void;
  highlightNode: (nodeId: string | null) => void;
  clearHighlights: () => void;
  cancelActiveRequest: () => void;
  resetSession: (nextSessionId?: string) => void;
}

const DEFAULT_SESSION_ID = "forensics-aws-gcp-2023";
const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function buildMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildInitialMessages(): ChatMessage[] {
  return [
    {
      id: "msg-seed-user",
      role: "user",
      content: PLANTED_FORENSICS_QUESTION,
      timestamp: "2023-10-12T16:46:00Z",
    },
    {
      id: "msg-seed-assistant",
      role: "assistant",
      content: MOCK_ASK_RESPONSE.answer,
      timestamp: MOCK_ASK_RESPONSE.query_timestamp ?? "2026-12-19T17:47:48Z",
      citations: MOCK_ASK_RESPONSE.citations,
      confidence: MOCK_ASK_RESPONSE.confidence,
      cypher_query: MOCK_ASK_RESPONSE.cypher_query,
    },
  ];
}

function findLinkedNodeId(
  recordId: string,
  citations: Citation[],
  nodes: GraphNode[],
  edges: GraphEdge[]
): string | null {
  const citation = citations.find((item) => item.record_id === recordId);
  if (citation) {
    const nodeByUrl = nodes.find(
      (node) => node.url && node.url === citation.url
    );
    if (nodeByUrl) return nodeByUrl.id;
  }

  const matchingEdge = edges.find(
    (edge) => edge.source_record_id === recordId
  );
  if (matchingEdge) {
    return matchingEdge.target || matchingEdge.source;
  }

  if (citation) {
    const authorNode = nodes.find(
      (node) => node.label === "Person" && node.name === citation.author
    );
    if (authorNode) return authorNode.id;
  }

  return null;
}

function buildMockFollowUpResponse(question: string): AskResponse {
  const normalized = question.toLowerCase();
  const isPlantedMatch =
    normalized.includes("aws") ||
    normalized.includes("gcp") ||
    normalized.includes("2023") ||
    normalized.includes("concern");

  if (isPlantedMatch) {
    return {
      ...MOCK_ASK_RESPONSE,
      query_timestamp: new Date().toISOString(),
    };
  }

  const matchingNodes = MOCK_ASK_RESPONSE.nodes.filter((node) =>
    normalized.split(/\s+/).some((token) =>
      token.length > 2 && node.name.toLowerCase().includes(token)
    )
  );
  const selectedNodes =
    matchingNodes.length > 0
      ? matchingNodes
      : MOCK_ASK_RESPONSE.nodes.slice(0, 6);
  const selectedNodeIds = new Set(selectedNodes.map((n) => n.id));
  const selectedEdges = MOCK_ASK_RESPONSE.edges.filter(
    (edge) =>
      selectedNodeIds.has(edge.source) || selectedNodeIds.has(edge.target)
  );

  return {
    answer: `Mock forensic synthesis for "${question}":\n\n- Grounded against ${selectedNodes.length} temporal graph entities and ${selectedEdges.length} verified relationships from the 2023 AWS-to-GCP investigation dataset [1][6].\n- Switch to **Live API** in the header to execute against the FastAPI + Neo4j backend.`,
    citations: MOCK_ASK_RESPONSE.citations.slice(0, 3),
    nodes: selectedNodes,
    edges: selectedEdges,
    cypher_query: MOCK_ASK_RESPONSE.cypher_query,
    query_timestamp: new Date().toISOString(),
    confidence: 0.88,
  };
}

export function useChronoSession(
  options: UseChronoSessionOptions = {}
): UseChronoSessionReturn {
  const {
    initialSessionId = DEFAULT_SESSION_ID,
    initialDatasetMode = "mock",
    apiBaseUrl = DEFAULT_API_BASE_URL,
    seedMockConversation = true,
  } = options;

  const [sessionId, setSessionId] = useState<string>(initialSessionId);
  const [datasetMode, setDatasetMode] =
    useState<DatasetMode>(initialDatasetMode);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    seedMockConversation ? buildInitialMessages() : []
  );
  const [subgraph, setSubgraph] = useState<SubgraphState>(() =>
    seedMockConversation
      ? { nodes: MOCK_ASK_RESPONSE.nodes, edges: MOCK_ASK_RESPONSE.edges }
      : { nodes: [], edges: [] }
  );
  const [citations, setCitations] = useState<Citation[]>(() =>
    seedMockConversation ? MOCK_ASK_RESPONSE.citations : []
  );
  const [selectedCitationId, setSelectedCitationId] = useState<string | null>(
    null
  );
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(
    null
  );
  const [cypherQuery, setCypherQuery] = useState<string | null>(() =>
    seedMockConversation ? (MOCK_ASK_RESPONSE.cypher_query ?? null) : null
  );
  const [confidence, setConfidence] = useState<number | null>(() =>
    seedMockConversation ? (MOCK_ASK_RESPONSE.confidence ?? null) : null
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAsyncHandles = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAsyncHandles();
    };
  }, [clearAsyncHandles]);

  const cancelActiveRequest = useCallback(() => {
    clearAsyncHandles();
    setIsLoading(false);
    setIsStreaming(false);
  }, [clearAsyncHandles]);

  const toggleDatasetMode = useCallback(() => {
    setDatasetMode((prev) => (prev === "mock" ? "live" : "mock"));
    setError(null);
  }, []);

  const selectCitation = useCallback(
    (recordId: string | null) => {
      setSelectedCitationId(recordId);
      if (!recordId) {
        setHighlightedNodeId(null);
        return;
      }
      const linkedNodeId = findLinkedNodeId(
        recordId,
        citations,
        subgraph.nodes,
        subgraph.edges
      );
      if (linkedNodeId) {
        setHighlightedNodeId(linkedNodeId);
      }
    },
    [citations, subgraph.nodes, subgraph.edges]
  );

  const highlightNode = useCallback((nodeId: string | null) => {
    setHighlightedNodeId(nodeId);
  }, []);

  const clearHighlights = useCallback(() => {
    setSelectedCitationId(null);
    setHighlightedNodeId(null);
  }, []);

  const streamAssistantMessage = useCallback(
    (assistantMessageId: string, response: AskResponse) => {
      const fullText = response.answer;
      const chunkSize = Math.max(12, Math.ceil(fullText.length / 28));
      let cursor = 0;

      setIsLoading(false);
      setIsStreaming(true);

      streamTimerRef.current = setInterval(() => {
        cursor = Math.min(fullText.length, cursor + chunkSize);
        const partial = fullText.slice(0, cursor);
        const finished = cursor >= fullText.length;

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMessageId ? { ...msg, content: partial } : msg
          )
        );

        if (finished) {
          if (streamTimerRef.current) {
            clearInterval(streamTimerRef.current);
            streamTimerRef.current = null;
          }
          setIsStreaming(false);
        }
      }, 28);
    },
    []
  );

  const submitQuestion = useCallback(
    async (
      question: string,
      overrides: Omit<AskRequest, "question" | "session_id"> = {}
    ) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      clearAsyncHandles();
      setError(null);
      setSelectedCitationId(null);
      setHighlightedNodeId(null);
      setIsLoading(true);
      setIsStreaming(false);

      const userMessage: ChatMessage = {
        id: buildMessageId("msg-user"),
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      const assistantMessageId = buildMessageId("msg-assistant");

      setMessages((prev) => [...prev, userMessage]);

      try {
        let response: AskResponse;

        if (datasetMode === "mock") {
          await new Promise<void>((resolve) => setTimeout(resolve, 260));
          response = buildMockFollowUpResponse(trimmed);
        } else {
          const controller = new AbortController();
          abortControllerRef.current = controller;

          const payload: AskRequest = {
            question: trimmed,
            session_id: sessionId,
            ...overrides,
          };

          const res = await fetch(
            `${apiBaseUrl.replace(/\/+$/, "")}/ask`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: controller.signal,
            }
          );

          if (!res.ok) {
            throw new Error(`API request failed with status ${res.status}`);
          }

          response = (await res.json()) as AskResponse;
        }

        setSubgraph({
          nodes: response.nodes ?? [],
          edges: response.edges ?? [],
        });
        setCitations(response.citations ?? []);
        setCypherQuery(response.cypher_query ?? null);
        setConfidence(response.confidence ?? null);

        const assistantPlaceholder: ChatMessage = {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          timestamp: response.query_timestamp ?? new Date().toISOString(),
          citations: response.citations ?? [],
          confidence: response.confidence,
          cypher_query: response.cypher_query ?? null,
        };

        setMessages((prev) => [...prev, assistantPlaceholder]);
        streamAssistantMessage(assistantMessageId, response);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Failed to retrieve forensic response.";
        setError(message);
        setIsLoading(false);
        setIsStreaming(false);
      }
    },
    [
      apiBaseUrl,
      clearAsyncHandles,
      datasetMode,
      sessionId,
      streamAssistantMessage,
    ]
  );

  const resetSession = useCallback(
    (nextSessionId?: string) => {
      clearAsyncHandles();
      const targetId =
        nextSessionId ??
        `forensics-${Date.now().toString(36)}`;
      setSessionId(targetId);
      setMessages([]);
      setSubgraph({ nodes: [], edges: [] });
      setCitations([]);
      setSelectedCitationId(null);
      setHighlightedNodeId(null);
      setCypherQuery(null);
      setConfidence(null);
      setIsLoading(false);
      setIsStreaming(false);
      setError(null);
    },
    [clearAsyncHandles]
  );

  const sessionStatus = useMemo<SessionStatus>(() => {
    if (error) return "error";
    if (isLoading || isStreaming) return "analyzing";
    if (datasetMode === "live") return "connected";
    return "ready";
  }, [datasetMode, error, isLoading, isStreaming]);

  return {
    session_id: sessionId,
    sessionStatus,
    datasetMode,
    setDatasetMode,
    toggleDatasetMode,
    messages,
    subgraph,
    citations,
    selectedCitationId,
    highlightedNodeId,
    cypherQuery,
    confidence,
    isLoading,
    isStreaming,
    error,
    submitQuestion,
    selectCitation,
    highlightNode,
    clearHighlights,
    cancelActiveRequest,
    resetSession,
  };
}
