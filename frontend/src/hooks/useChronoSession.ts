"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DatasetMode, SessionStatus } from "@/src/components/Navbar";
import {
  MOCK_ASK_RESPONSE,
  PLANTED_FORENSICS_QUESTION,
} from "@/src/data/mockForensicsData";
import {
  streamAskResponse,
  type StreamTransport,
} from "@/src/services/askService";
import type {
  AskRequest,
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
  wsUrl?: string;
  transport?: StreamTransport;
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

export function useChronoSession(
  options: UseChronoSessionOptions = {}
): UseChronoSessionReturn {
  const {
    initialSessionId = DEFAULT_SESSION_ID,
    initialDatasetMode = "mock",
    apiBaseUrl = DEFAULT_API_BASE_URL,
    wsUrl,
    transport = "auto",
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

  const clearAsyncHandles = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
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

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const userMessage: ChatMessage = {
        id: buildMessageId("msg-user"),
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      const assistantMessageId = buildMessageId("msg-assistant");
      let assistantCreated = false;

      const ensureAssistantMessage = (
        initialContent: string,
        meta?: {
          citations?: Citation[];
          confidence?: number;
          cypher_query?: string | null;
          timestamp?: string;
        }
      ) => {
        if (assistantCreated) return;
        assistantCreated = true;
        const placeholder: ChatMessage = {
          id: assistantMessageId,
          role: "assistant",
          content: initialContent,
          timestamp: meta?.timestamp ?? new Date().toISOString(),
          citations: meta?.citations,
          confidence: meta?.confidence,
          cypher_query: meta?.cypher_query,
        };
        setMessages((prev) => [...prev, placeholder]);
      };

      setMessages((prev) => [...prev, userMessage]);

      try {
        await streamAskResponse({
          mode: datasetMode,
          apiBaseUrl,
          wsUrl,
          transport,
          signal: controller.signal,
          request: {
            question: trimmed,
            session_id: sessionId,
            ...overrides,
          },
          onMetadata: (meta) => {
            setSubgraph({ nodes: meta.nodes, edges: meta.edges });
            setCitations(meta.citations);
            setCypherQuery(meta.cypher_query ?? null);
            setConfidence(meta.confidence ?? null);
            setIsLoading(false);
            setIsStreaming(true);

            ensureAssistantMessage("", {
              citations: meta.citations,
              confidence: meta.confidence,
              cypher_query: meta.cypher_query ?? null,
              timestamp: meta.query_timestamp,
            });
          },
          onToken: (_token, accumulated) => {
            setIsLoading(false);
            setIsStreaming(true);
            if (!assistantCreated) {
              ensureAssistantMessage(accumulated);
              return;
            }
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, content: accumulated }
                  : msg
              )
            );
          },
          onComplete: (finalResponse) => {
            setSubgraph({
              nodes: finalResponse.nodes ?? [],
              edges: finalResponse.edges ?? [],
            });
            setCitations(finalResponse.citations ?? []);
            setCypherQuery(finalResponse.cypher_query ?? null);
            setConfidence(finalResponse.confidence ?? null);

            if (!assistantCreated) {
              ensureAssistantMessage(finalResponse.answer, {
                citations: finalResponse.citations,
                confidence: finalResponse.confidence,
                cypher_query: finalResponse.cypher_query ?? null,
                timestamp: finalResponse.query_timestamp,
              });
            } else {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId
                    ? {
                        ...msg,
                        content: finalResponse.answer,
                        citations: finalResponse.citations,
                        confidence: finalResponse.confidence,
                        cypher_query: finalResponse.cypher_query ?? null,
                        timestamp:
                          finalResponse.query_timestamp ?? msg.timestamp,
                      }
                    : msg
                )
              );
            }

            setIsLoading(false);
            setIsStreaming(false);
          },
        });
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
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [
      apiBaseUrl,
      clearAsyncHandles,
      datasetMode,
      sessionId,
      transport,
      wsUrl,
    ]
  );

  const resetSession = useCallback(
    (nextSessionId?: string) => {
      clearAsyncHandles();
      const targetId =
        nextSessionId ?? `forensics-${Date.now().toString(36)}`;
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
