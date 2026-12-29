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

  if (
    normalized.includes("kubernetes") ||
    normalized.includes("k8s") ||
    normalized.includes("drove")
  ) {
    return {
      ...MOCK_ASK_RESPONSE,
      answer: `The Kubernetes (AWS EKS → GCP GKE Autopilot) migration was driven by four key contributors across architecture, governance, security, and data engineering:

- **Priya Nair (Principal Infrastructure Architect):** Initiated the business case in **FIN-214** [1] and modeled the GKE Autopilot + BigQuery CUD savings (~34% TCO reduction, removing $68k/mo in NAT Gateway fees) [2].
- **Elena Rostova (VP of Platform Engineering):** Formally ratified the EKS deprecation and GKE migration roadmap in **ADR-042** (PR #418) on June 15, 2023 [6].
- **Marcus Vance (Staff SRE / Security Lead):** Enforced **SEC-389** security gates [5] and directly committed \`9f4c21a\` to bootstrap the production GKE Autopilot, VPC-SC perimeter, and 30-day Cloud KMS CMEK Terraform module [7].
- **Devon Brooks (Senior Data Platform Engineer):** Isolated multi-cloud Terraform state workspaces [4] and shipped the dual-write CDC and cutover validation pipeline (\`c71e80b\`) through October 2023 [8].`,
      query_timestamp: new Date().toISOString(),
      confidence: 0.94,
    };
  }

  if (
    normalized.includes("concern") ||
    normalized.includes("delay") ||
    normalized.includes("q3") ||
    normalized.includes("blocker")
  ) {
    return {
      ...MOCK_ASK_RESPONSE,
      answer: `Q3 production cutover was intentionally delayed from the originally proposed Q2/early-Q3 window by three concrete engineering and security concerns:

- **IAM & Perimeter Blast Radius (March–April 2023):** Staff SRE Marcus Vance objected to an early cutover because GCP Workload Identity federation, VPC Service Controls (VPC-SC) perimeters, and 30-day Cloud KMS CMEK auto-rotation had not passed audit [3]. He formalized **SEC-389** as a hard release blocker [5].
- **Spark Shuffle Latency & State Drift (March–May 2023):** Senior Data Engineer Devon Brooks benchmarked EMR-to-Dataproc migration and uncovered a +28% p95 shuffle latency spike on skewed Parquet partitions alongside Terraform state-lock drift risks [4].
- **Mandatory 6-Week Shadow Validation (June–September 2023):** **ADR-042** mandated closing SEC-389 (` + "`9f4c21a`" + ` in July) [6][7] and completing dual-write CDC shadow validation (\`c71e80b\`) across August–September before final cutover sign-off in October [8].`,
      query_timestamp: new Date().toISOString(),
      confidence: 0.95,
    };
  }

  if (
    normalized.includes("opinion") ||
    normalized.includes("shift") ||
    normalized.includes("over time") ||
    normalized.includes("sentiment")
  ) {
    return {
      ...MOCK_ASK_RESPONSE,
      answer: `Engineering sentiment toward GCP shifted from early cost-driven advocacy vs. security skepticism in Q1 to full operational consensus by October 2023:

- **Jan–Feb 2023 (Cost-Led Advocacy):** Priya Nair escalated the +42% AWS egress spike (**FIN-214**) [1] and advocated for GCP GKE + BigQuery CUDs [2].
- **Mar–Apr 2023 (Security & Data Pushback):** Both Marcus Vance and Devon Brooks argued against immediate GCP adoption—citing VPC-SC/KMS gaps [3], **SEC-389** audit requirements [5], and Dataproc shuffle regressions [4].
- **Jun–Jul 2023 (Conditional Alignment):** After Terraform workspace isolation and **ADR-042** locked in hard guardrails [6], Marcus merged \`9f4c21a\` to resolve the security blockers [7].
- **Aug–Oct 2023 (Validated Consensus):** Following 99.98% dual-write CDC parity in September–October, Marcus and the platform team signed off on final cutover, realizing $71k in first-cycle savings [8].`,
      query_timestamp: new Date().toISOString(),
      confidence: 0.93,
    };
  }

  if (
    normalized.includes("compare") ||
    normalized.includes("q1") ||
    normalized.includes("q4") ||
    normalized.includes("stance")
  ) {
    return {
      ...MOCK_ASK_RESPONSE,
      answer: `Comparing Q1 vs Q4 2023 engineering stances across the temporal graph reveals a decisive convergence:

- **Q1 2023 (Divided — Cost Urgency vs. Platform Risk):** Priya Nair pushed to exit AWS after **FIN-214** exposed a +42% QoQ spend surge ($261k) [1][2], whereas Marcus Vance and Devon Brooks argued against an immediate GCP switch due to unverified VPC-SC/CMEK controls and +28% Dataproc shuffle latency [3][4].
- **Q2–Q3 2023 (Conditional Guardrails):** **SEC-389** and **ADR-042** bridged both camps by making security sign-off (\`9f4c21a\`) and 6-week dual-write shadow parity prerequisites [5][6][7].
- **Q4 2023 (Unified Cutover):** With 99.98% CDC row parity verified across September–October, Marcus joined Priya and Devon in signing off on AWS teardown, capturing $71k in first-cycle savings [8].`,
      query_timestamp: new Date().toISOString(),
      confidence: 0.94,
    };
  }

  if (normalized.includes("commit") && normalized.includes("by ")) {
    const authorMatch = /by\s+([a-z\s]+)/i.exec(question);
    const authorName = authorMatch ? authorMatch[1].trim() : "this author";
    const authorNodes = MOCK_ASK_RESPONSE.nodes.filter(
      (node) =>
        node.label === "Commit" ||
        node.label === "Decision" ||
        node.name.toLowerCase().includes(authorName.toLowerCase())
    );
    const authorNodeIds = new Set(authorNodes.map((n) => n.id));
    const authorEdges = MOCK_ASK_RESPONSE.edges.filter(
      (edge) =>
        authorNodeIds.has(edge.source) || authorNodeIds.has(edge.target)
    );

    return {
      ...MOCK_ASK_RESPONSE,
      answer: `Forensic commit & artifact trace for **${authorName}**:

- **Infrastructure & Security Module (\`9f4c21a\`):** Merged July 19, 2023 by Marcus Vance to provision GKE Autopilot, VPC-SC ingress/egress perimeters, and 30-day Cloud KMS CMEK rotation, closing **SEC-389** [5][7].
- **Dual-Write CDC Pipeline (\`c71e80b\`):** Shipped August 28, 2023 by Devon Brooks to mirror S3/GCS partitions and enable canary cutover flags across the 6-week validation window [8].
- **Governance Approval (\`ADR-042\` / PR #418):** Ratified June 15, 2023 by Elena Rostova with isolated Terraform state workspaces protecting multi-cloud deploys [4][6].`,
      nodes: authorNodes.length > 0 ? authorNodes : MOCK_ASK_RESPONSE.nodes,
      edges: authorEdges.length > 0 ? authorEdges : MOCK_ASK_RESPONSE.edges,
      query_timestamp: new Date().toISOString(),
      confidence: 0.92,
    };
  }

  const isPlantedMatch =
    normalized.includes("aws") ||
    normalized.includes("gcp") ||
    normalized.includes("2023");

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

  await waitWithSignal(960, signal);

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
