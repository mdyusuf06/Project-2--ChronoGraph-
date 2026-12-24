import type { DatasetMode } from "@/src/components/Navbar";
import { MOCK_ASK_RESPONSE } from "@/src/data/mockForensicsData";
import type {
  AskRequest,
  AskResponse,
  Citation,
  GraphEdge,
  GraphNode,
} from "@/src/types/chronograph";

export type StreamTransport = "auto" | "sse" | "websocket";

export interface AskMetadataPayload {
  nodes: GraphNode[];
  edges: GraphEdge[];
  citations: Citation[];
  cypher_query?: string | null;
  confidence?: number;
  query_timestamp?: string;
}

export interface StreamAskOptions {
  mode: DatasetMode;
  request: AskRequest;
  apiBaseUrl?: string;
  wsUrl?: string;
  transport?: StreamTransport;
  signal?: AbortSignal;
  tokenDelayMs?: number;
  onMetadata?: (metadata: AskMetadataPayload) => void;
  onToken?: (token: string, accumulated: string) => void;
  onComplete?: (response: AskResponse) => void;
}

interface RawSsePayload {
  type?: string;
  event?: string;
  token?: string;
  delta?: string;
  text?: string;
  content?: string;
  answer?: string;
  error?: string;
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  citations?: Citation[];
  cypher_query?: string | null;
  confidence?: number;
  query_timestamp?: string;
}

const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function buildAbortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(buildAbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(buildAbortError());
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function buildMockResponseForQuestion(question: string): AskResponse {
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

  const tokens = normalized.split(/\s+/).filter((token) => token.length > 2);
  const matchingNodes = MOCK_ASK_RESPONSE.nodes.filter((node) =>
    tokens.some((token) => node.name.toLowerCase().includes(token))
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
    answer: `Mock forensic synthesis for "${question}":\n\n- Grounded against ${selectedNodes.length} temporal graph entities and ${selectedEdges.length} verified relationships from the 2023 AWS-to-GCP investigation dataset [1][6].\n- Switch to **Live API** in the header to stream directly from the FastAPI + Neo4j backend.`,
    citations: MOCK_ASK_RESPONSE.citations.slice(0, 3),
    nodes: selectedNodes,
    edges: selectedEdges,
    cypher_query: MOCK_ASK_RESPONSE.cypher_query,
    query_timestamp: new Date().toISOString(),
    confidence: 0.88,
  };
}

function tokenizeText(text: string): string[] {
  const tokens = text.match(/\S+\s*/g);
  return tokens && tokens.length > 0 ? tokens : [text];
}

async function streamMockResponse(options: StreamAskOptions): Promise<AskResponse> {
  const {
    request,
    signal,
    tokenDelayMs = 22,
    onMetadata,
    onToken,
    onComplete,
  } = options;

  await waitWithSignal(220, signal);

  const response = buildMockResponseForQuestion(request.question);
  onMetadata?.({
    nodes: response.nodes,
    edges: response.edges,
    citations: response.citations,
    cypher_query: response.cypher_query,
    confidence: response.confidence,
    query_timestamp: response.query_timestamp,
  });

  const tokens = tokenizeText(response.answer);
  let accumulated = "";

  for (const token of tokens) {
    if (signal?.aborted) {
      throw buildAbortError();
    }
    accumulated += token;
    onToken?.(token, accumulated);
    await waitWithSignal(tokenDelayMs, signal);
  }

  onComplete?.(response);
  return response;
}

function mergeMetadata(
  current: AskMetadataPayload,
  incoming: RawSsePayload
): AskMetadataPayload {
  return {
    nodes: incoming.nodes ?? current.nodes,
    edges: incoming.edges ?? current.edges,
    citations: incoming.citations ?? current.citations,
    cypher_query:
      incoming.cypher_query !== undefined
        ? incoming.cypher_query
        : current.cypher_query,
    confidence:
      incoming.confidence !== undefined
        ? incoming.confidence
        : current.confidence,
    query_timestamp: incoming.query_timestamp ?? current.query_timestamp,
  };
}

function extractTokenText(payload: RawSsePayload): string | null {
  if (typeof payload.token === "string") return payload.token;
  if (typeof payload.delta === "string") return payload.delta;
  if (typeof payload.text === "string") return payload.text;
  if (typeof payload.content === "string") return payload.content;
  return null;
}

function parseSseBlock(block: string): { event: string; data: string } | null {
  const lines = block.split(/\r?\n/);
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;
  return { event: eventName, data: dataLines.join("\n") };
}

async function streamViaSse(options: StreamAskOptions): Promise<AskResponse> {
  const {
    request,
    apiBaseUrl = DEFAULT_API_BASE_URL,
    signal,
    onMetadata,
    onToken,
    onComplete,
  } = options;

  const endpoint = `${apiBaseUrl.replace(/\/+$/, "")}/ask`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream, application/json",
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!res.ok) {
    throw new Error(`API request failed with status ${res.status}`);
  }

  const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";

  // Standard JSON fallback if backend returns non-streaming AskResponse
  if (!contentType.includes("text/event-stream") || !res.body) {
    const json = (await res.json()) as AskResponse;
    onMetadata?.({
      nodes: json.nodes ?? [],
      edges: json.edges ?? [],
      citations: json.citations ?? [],
      cypher_query: json.cypher_query ?? null,
      confidence: json.confidence,
      query_timestamp: json.query_timestamp,
    });
    if (json.answer) {
      onToken?.(json.answer, json.answer);
    }
    onComplete?.(json);
    return json;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let metadata: AskMetadataPayload = {
    nodes: [],
    edges: [],
    citations: [],
    cypher_query: null,
  };

  const handleFrame = (eventName: string, rawData: string): boolean => {
    if (rawData === "[DONE]" || eventName === "done") {
      return true;
    }

    let parsed: RawSsePayload | null = null;
    try {
      parsed = JSON.parse(rawData) as RawSsePayload;
    } catch {
      // Treat plain-text SSE data frames as raw tokens.
      accumulated += rawData;
      onToken?.(rawData, accumulated);
      return false;
    }

    if (parsed.error || eventName === "error") {
      throw new Error(parsed.error ?? "Streaming error from /ask endpoint");
    }

    if (
      parsed.nodes !== undefined ||
      parsed.edges !== undefined ||
      parsed.citations !== undefined ||
      parsed.cypher_query !== undefined ||
      parsed.type === "metadata" ||
      eventName === "metadata"
    ) {
      metadata = mergeMetadata(metadata, parsed);
      onMetadata?.(metadata);
    }

    const token = extractTokenText(parsed);
    if (token !== null) {
      accumulated += token;
      onToken?.(token, accumulated);
    } else if (typeof parsed.answer === "string" && !accumulated) {
      accumulated = parsed.answer;
      onToken?.(parsed.answer, accumulated);
    }

    return parsed.type === "done";
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      const parsedFrame = parseSseBlock(frame);
      if (!parsedFrame) continue;
      const shouldStop = handleFrame(parsedFrame.event, parsedFrame.data);
      if (shouldStop) {
        await reader.cancel();
        const finalResponse: AskResponse = {
          answer: accumulated,
          citations: metadata.citations,
          nodes: metadata.nodes,
          edges: metadata.edges,
          cypher_query: metadata.cypher_query ?? null,
          query_timestamp: metadata.query_timestamp ?? new Date().toISOString(),
          confidence: metadata.confidence,
        };
        onComplete?.(finalResponse);
        return finalResponse;
      }
    }
  }

  if (buffer.trim()) {
    const trailing = parseSseBlock(buffer);
    if (trailing) {
      handleFrame(trailing.event, trailing.data);
    }
  }

  const finalResponse: AskResponse = {
    answer: accumulated,
    citations: metadata.citations,
    nodes: metadata.nodes,
    edges: metadata.edges,
    cypher_query: metadata.cypher_query ?? null,
    query_timestamp: metadata.query_timestamp ?? new Date().toISOString(),
    confidence: metadata.confidence,
  };
  onComplete?.(finalResponse);
  return finalResponse;
}

function toWebSocketUrl(apiBaseUrl: string, explicitWsUrl?: string): string {
  if (explicitWsUrl) return explicitWsUrl;
  const trimmed = apiBaseUrl.replace(/\/+$/, "");
  if (trimmed.startsWith("https://")) {
    return `${trimmed.replace(/^https:\/\//, "wss://")}/ask/ws`;
  }
  if (trimmed.startsWith("http://")) {
    return `${trimmed.replace(/^http:\/\//, "ws://")}/ask/ws`;
  }
  return `${trimmed}/ask/ws`;
}

function streamViaWebSocket(options: StreamAskOptions): Promise<AskResponse> {
  const {
    request,
    apiBaseUrl = DEFAULT_API_BASE_URL,
    wsUrl,
    signal,
    onMetadata,
    onToken,
    onComplete,
  } = options;

  if (signal?.aborted) {
    return Promise.reject(buildAbortError());
  }

  const targetUrl = toWebSocketUrl(apiBaseUrl, wsUrl);

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(targetUrl);
    let accumulated = "";
    let settled = false;
    let metadata: AskMetadataPayload = {
      nodes: [],
      edges: [],
      citations: [],
      cypher_query: null,
    };

    const cleanup = () => {
      signal?.removeEventListener("abort", handleAbort);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      ws.close();
      reject(buildAbortError());
    };

    signal?.addEventListener("abort", handleAbort, { once: true });

    ws.addEventListener("open", () => {
      ws.send(JSON.stringify(request));
    });

    ws.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : "";
      if (!raw) return;

      if (raw === "[DONE]") {
        if (settled) return;
        settled = true;
        cleanup();
        ws.close();
        const finalResponse: AskResponse = {
          answer: accumulated,
          citations: metadata.citations,
          nodes: metadata.nodes,
          edges: metadata.edges,
          cypher_query: metadata.cypher_query ?? null,
          query_timestamp: metadata.query_timestamp ?? new Date().toISOString(),
          confidence: metadata.confidence,
        };
        onComplete?.(finalResponse);
        resolve(finalResponse);
        return;
      }

      try {
        const parsed = JSON.parse(raw) as RawSsePayload;
        if (parsed.error) {
          if (settled) return;
          settled = true;
          cleanup();
          ws.close();
          reject(new Error(parsed.error));
          return;
        }

        if (
          parsed.nodes !== undefined ||
          parsed.edges !== undefined ||
          parsed.citations !== undefined ||
          parsed.cypher_query !== undefined ||
          parsed.type === "metadata"
        ) {
          metadata = mergeMetadata(metadata, parsed);
          onMetadata?.(metadata);
        }

        const token = extractTokenText(parsed);
        if (token !== null) {
          accumulated += token;
          onToken?.(token, accumulated);
        } else if (typeof parsed.answer === "string" && !accumulated) {
          accumulated = parsed.answer;
          onToken?.(parsed.answer, accumulated);
        }

        if (parsed.type === "done") {
          settled = true;
          cleanup();
          ws.close();
          const finalResponse: AskResponse = {
            answer: accumulated,
            citations: metadata.citations,
            nodes: metadata.nodes,
            edges: metadata.edges,
            cypher_query: metadata.cypher_query ?? null,
            query_timestamp: metadata.query_timestamp ?? new Date().toISOString(),
            confidence: metadata.confidence,
          };
          onComplete?.(finalResponse);
          resolve(finalResponse);
        }
      } catch {
        accumulated += raw;
        onToken?.(raw, accumulated);
      }
    });

    ws.addEventListener("error", () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("WebSocket connection to /ask failed."));
    });

    ws.addEventListener("close", () => {
      if (settled) return;
      settled = true;
      cleanup();
      const finalResponse: AskResponse = {
        answer: accumulated,
        citations: metadata.citations,
        nodes: metadata.nodes,
        edges: metadata.edges,
        cypher_query: metadata.cypher_query ?? null,
        query_timestamp: metadata.query_timestamp ?? new Date().toISOString(),
        confidence: metadata.confidence,
      };
      onComplete?.(finalResponse);
      resolve(finalResponse);
    });
  });
}

export async function streamAskResponse(
  options: StreamAskOptions
): Promise<AskResponse> {
  if (options.mode === "mock") {
    return streamMockResponse(options);
  }

  const useWebSocket =
    options.transport === "websocket" ||
    Boolean(options.wsUrl) ||
    Boolean(
      options.apiBaseUrl &&
        (options.apiBaseUrl.startsWith("ws://") ||
          options.apiBaseUrl.startsWith("wss://"))
    );

  if (useWebSocket) {
    return streamViaWebSocket(options);
  }

  return streamViaSse(options);
}
