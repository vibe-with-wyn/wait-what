export interface WatchTopic {
  id: string;
  label: string;
  query: string;
  keywords: readonly string[];
}

export const WATCHLIST_CATALOG: readonly WatchTopic[] = [
  {
    id: 'agent-skills',
    label: 'Agent Skills & SKILL.md',
    query: 'agent skills SKILL.md',
    keywords: ['skill.md', 'agent skill', 'agent skills', 'last30days', 'npx skills'],
  },
  {
    id: 'coding-agents',
    label: 'Coding Agents & Harnesses',
    query: 'coding agents harness',
    keywords: ['coding agent', 'agent harness', 'harness engineering', 'claude code', 'codex', 'cursor', 'opencode', 'aider'],
  },
  {
    id: 'mcp-tools',
    label: 'MCP & Tool Protocols',
    query: 'MCP server tools',
    keywords: ['mcp', 'model context protocol', 'tool calling', 'function calling', 'json-rpc'],
  },
  {
    id: 'context-engineering',
    label: 'Context Engineering',
    query: 'context engineering LLM',
    keywords: ['context engineering', 'compaction', 'scratchpad', 'context window', 'prompt caching', 'retrieval'],
  },
  {
    id: 'memory-evals',
    label: 'AI Memory & Evals',
    query: 'AI agent memory evals',
    keywords: ['agent memory', 'evals', 'benchmark', 'swe-bench', 'observability', 'hallucination'],
  },
  {
    id: 'local-llms',
    label: 'Local & Open-Weight LLMs',
    query: 'local LLM open weight ollama',
    keywords: ['local llm', 'ollama', 'llama.cpp', 'open-weight', 'open weight', 'gguf', 'vllm', 'quantization'],
  },
  {
    id: 'browser-agents',
    label: 'Browser & Computer-Use Agents',
    query: 'browser use computer use AI agent',
    keywords: ['browser use', 'computer use', 'playwright', 'headless browser', 'web automation', 'devtools'],
  },
  {
    id: 'voice-multimodal',
    label: 'Voice & Multimodal Agents',
    query: 'realtime voice multimodal AI agent',
    keywords: ['voice agent', 'realtime audio', 'speech-to-speech', 'multimodal', 'vision model', 'webrtc'],
  },
  {
    id: 'ai-security',
    label: 'AI Security & Sandboxing',
    query: 'prompt injection AI agent security',
    keywords: ['prompt injection', 'sandbox', 'jailbreak', 'ai security', 'guardrail', 'exfiltration'],
  },
  {
    id: 'web-frontend',
    label: 'Modern Web & Frontend',
    query: 'React Tailwind Vite web framework release',
    keywords: ['react', 'tailwind', 'vite', 'web components', 'typescript', 'pwa', 'browser api'],
  },
  {
    id: 'cloud-edge',
    label: 'Cloud, Edge & DevTools',
    query: 'Cloudflare Workers serverless edge devtools',
    keywords: ['cloudflare', 'workers', 'serverless', 'edge runtime', 'docker', 'sqlite', 'postgres'],
  },
  {
    id: 'dev-debates',
    label: 'Dev Career & IT Debates',
    query: 'AI coding agents developer workflow debate',
    keywords: ['junior dev', 'hiring', 'burnout', 'open source license', 'vibe coding', 'layoffs', 'ai hype'],
  },
] as const;

export const WATCHLIST_TOPIC_IDS: readonly string[] = WATCHLIST_CATALOG.map((t) => t.id);

export const WATCHLIST_TOPIC_MAP: ReadonlyMap<string, WatchTopic> = new Map(
  WATCHLIST_CATALOG.map((t) => [t.id, t])
);

export const DEFAULT_WATCHLIST_QUERIES: string[] = WATCHLIST_CATALOG.map((t) => t.query);

export function sanitizeMutedTopicIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>();
  for (const val of raw) {
    if (typeof val === 'string' && WATCHLIST_TOPIC_MAP.has(val)) {
      valid.add(val);
    }
  }
  return Array.from(valid);
}

export function getKeywordsForMutedTopics(mutedIds: readonly string[]): string[] {
  const keywords = new Set<string>();
  for (const id of mutedIds) {
    const topic = WATCHLIST_TOPIC_MAP.get(id);
    if (!topic) continue;
    for (const kw of topic.keywords) {
      keywords.add(kw.toLowerCase());
    }
  }
  return Array.from(keywords);
}

/**
 * Picks a deterministic rotating slice of topics per day (or offset)
 * so WaitWhat covers all 12 curated topics across every 3 days
 * without exceeding free-tier HN/GitHub/Gemini limits.
 */
export function pickRotatingTopics(
  topics: readonly string[],
  batchSize = 4,
  now = new Date()
): string[] {
  if (topics.length <= batchSize) return [...topics];
  const dayIndex = Math.floor(now.getTime() / (24 * 60 * 60 * 1000));
  const totalBatches = Math.ceil(topics.length / batchSize);
  const batchIndex = dayIndex % totalBatches;
  const start = (batchIndex * batchSize) % topics.length;
  const selected: string[] = [];
  for (let i = 0; i < batchSize; i++) {
    selected.push(topics[(start + i) % topics.length]);
  }
  return selected;
}
