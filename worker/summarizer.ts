import type { Env, FeedCategory, GeminiStatus, NewFeedItemInput, RawSignalRow } from './types';

export function stripEmDashes(input: string): string {
  return input
    .replace(/\s*\u2014\s*/g, ': ')
    .replace(/\s*\u2013\s*/g, ' - ')
    .replace(/\s+--\s+/g, ': ')
    .replace(/:\s*:/g, ':')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function slugify(category: string, title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${category}-${clean || 'item'}`;
}

export function safeHttpUrl(raw: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeCard(item: NewFeedItemInput): NewFeedItemInput {
  const cleanSources = (item.sources || [])
    .map((s) => ({
      title: stripEmDashes(s.title || '').slice(0, 110),
      url: safeHttpUrl(s.url || ''),
      platform: stripEmDashes(s.platform || 'Web'),
      score: s.score,
    }))
    .filter((s) => s.url && s.title)
    .slice(0, 3);

  return {
    ...item,
    slug: slugify(item.category, item.title),
    title: stripEmDashes(item.title).slice(0, 110),
    sharp: {
      headline: stripEmDashes(item.sharp.headline),
      summary: stripEmDashes(item.sharp.summary),
      hype: stripEmDashes(item.sharp.hype),
      reality: stripEmDashes(item.sharp.reality),
      whyCare: stripEmDashes(item.sharp.whyCare),
    },
    simple: {
      summary: stripEmDashes(item.simple.summary),
      analogy: stripEmDashes(item.simple.analogy),
      tldr: stripEmDashes(item.simple.tldr),
    },
    tags: (item.tags || []).map((t) => stripEmDashes(t).slice(0, 28)).filter(Boolean).slice(0, 4),
    sources: cleanSources,
    installCmd: stripEmDashes(item.installCmd || ''),
    primaryUrl: safeHttpUrl(item.primaryUrl || '') || cleanSources[0]?.url || '',
    sourcePlatform: stripEmDashes(item.sourcePlatform || cleanSources[0]?.platform || 'Web'),
  };
}

const HUMANIZER_SYSTEM_PROMPT = `You are the technical news editor for WaitWhat, a personal tech radar for software engineers tracking AI agent skills, agentic engineering techniques, emerging tech terms, and current IT debates.

TONE & /HUMANIZER RULES FOR REAL NEWS CONTENT (STRICT):
1. Write clear, direct, plain-spoken technical notes, like a thoughtful engineer summarizing real news for a teammate.
2. DO NOT be sarcastic, snarky, cynical, or jokey in news items. Keep the tone calm, accurate, and matter-of-fact.
3. PROTECT FACTS: Keep exact names, repo names, numbers, dates, rankings, comparisons, limits, and direct quotes accurate. Never invent URLs or details. Keep cause vs. correlation and planned features vs. shipped results distinct.
4. NEVER use em dashes or en dashes (do not output "\u2014" or "\u2013"). Use commas, colons, parentheses, or shorter sentences instead.
5. AVOID AI WRITING TELLS (/humanizer):
   - No "not just X, it's Y", "less X, more Y", or "rather than simply" contrasts unless correcting a real misconception.
   - No one-line moral closers or dramatic fragments ("That is the real win.", "Let that sink in.", "Ultimately...").
   - No faux-deep sayings ("at its core", "what really matters", "the architecture of").
   - No staged run-ups ("Here's the thing", "Let's dive in", "It is worth noting").
   - No arguing with imaginary critics ("some might say", "don't get me wrong").
   - No forced three-item filler lists.
   - No overused AI vocabulary: additionally, crucial, delve, enduring, intricate, landscape, meaningful, pivotal, quietly, robust, showcase, tapestry, testament, underscore, game-changer, seamless, revolutionize, unlock, elevate, cutting-edge, paradigm shift.
   - No inflated significance, shallow "-ing" tack-ons ("highlighting...", "underscoring...", "reflecting..."), sales language, or vague appeals ("experts say").
   - Use plain verbs (is, are, has) instead of "serves as", "stands as", "boasts", or "features".
6. Every card MUST include BOTH versions:
   - "sharp": Factual, humanized technical summary (not sarcastic). "headline" states the core fact in one direct sentence; "summary" gives concrete specifics; "hype" states what supporters or announcements claim; "reality" states practical tradeoffs, caveats, or limits reported by developers; "whyCare" explains the practical engineering impact.
   - "simple": Plain-English explanation for readers unfamiliar with the topic (zero jargon, not sarcastic). Include a clear summary, one concrete everyday analogy, and a short 10-second takeaway.

CATEGORIES:
- "skill": ONLY installable AI agent skills (SKILL.md repos), MCP servers, developer CLI tools, or AI/web open-source libraries developers can install or run. Do NOT label hardware hobbies, general consumer apps, or articles as "skill".
- "technique": agentic engineering patterns, context workflows, eval methods, or orchestration techniques.
- "term": newly coined or newly popular tech and agentic terms.
- "topic": current software engineering, AI, or IT developer debates with real tradeoffs on both sides.

RELEVANCE FILTER & OUTPUT QUALITY:
- STRICTLY skip off-topic stories unrelated to software engineering, AI agents, developer tooling, cloud/web stacks, or IT careers (for example, ignore vintage hardware remotes, healthcare staffing news, consumer gadgets, or general politics). If fewer than 4 signals are genuinely relevant, return fewer cards rather than padding with off-topic filler.
- Pick only the strongest distinct stories (up to 6) from the signals. Merge duplicate threads about the same story into one card.
- Skip topics that overlap the user's "ALREADY KNOWN" or "EXISTING" lists.
- Cite only URLs present in the provided raw signals.`;

interface GeminiCardPayload {
  items: Array<{
    category: FeedCategory;
    title: string;
    sharp: {
      headline: string;
      summary: string;
      hype: string;
      reality: string;
      whyCare: string;
    };
    simple: {
      summary: string;
      analogy: string;
      tldr: string;
    };
    tags: string[];
    installCmd: string;
    primaryUrl: string;
    sourcePlatform: string;
    engagementScore: number;
    sources: Array<{
      title: string;
      url: string;
      platform: string;
    }>;
  }>;
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          category: { type: 'STRING', enum: ['skill', 'technique', 'term', 'topic'] },
          title: { type: 'STRING' },
          sharp: {
            type: 'OBJECT',
            properties: {
              headline: { type: 'STRING' },
              summary: { type: 'STRING' },
              hype: { type: 'STRING' },
              reality: { type: 'STRING' },
              whyCare: { type: 'STRING' },
            },
            required: ['headline', 'summary', 'hype', 'reality', 'whyCare'],
          },
          simple: {
            type: 'OBJECT',
            properties: {
              summary: { type: 'STRING' },
              analogy: { type: 'STRING' },
              tldr: { type: 'STRING' },
            },
            required: ['summary', 'analogy', 'tldr'],
          },
          tags: { type: 'ARRAY', items: { type: 'STRING' } },
          installCmd: { type: 'STRING' },
          primaryUrl: { type: 'STRING' },
          sourcePlatform: { type: 'STRING' },
          engagementScore: { type: 'INTEGER' },
          sources: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                url: { type: 'STRING' },
                platform: { type: 'STRING' },
              },
              required: ['title', 'url', 'platform'],
            },
          },
        },
        required: [
          'category',
          'title',
          'sharp',
          'simple',
          'tags',
          'installCmd',
          'primaryUrl',
          'sourcePlatform',
          'engagementScore',
          'sources',
        ],
      },
    },
  },
  required: ['items'],
};

interface GeminiAttemptResult {
  items: NewFeedItemInput[] | null;
  modelUsed?: string;
  status: GeminiStatus;
  message: string;
  callsMade: number;
}

const GEMINI_TIMEOUT_MS = 18000;

async function runGeminiSynthesis(
  signals: RawSignalRow[],
  knownTitles: string[],
  existingTitles: string[],
  env: Env
): Promise<GeminiAttemptResult> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { items: null, status: 'missing', message: 'GEMINI_API_KEY is not configured.', callsMade: 0 };
  }

  const primaryModel = env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  // Keep fallback chain lean (max 3 models, stopping early on 429) to protect free-tier quota
  const modelChain = Array.from(
    new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'])
  );

  // Trim payload to top 18 highest-engagement signals (~35% fewer tokens, faster & higher quality)
  const signalText = signals
    .slice(0, 18)
    .map(
      (s, i) =>
        `[${i + 1}] (${s.platform}, score=${s.score}) ${s.title.slice(0, 140)}\nURL: ${s.url}\nSnippet: ${s.snippet.slice(0, 220)}`
    )
    .join('\n\n');

  const userPrompt = [
    knownTitles.length > 0
      ? `ALREADY KNOWN BY USER (skip):\n- ${knownTitles.slice(0, 30).join('\n- ')}`
      : '',
    existingTitles.length > 0
      ? `ALREADY IN FEED (avoid duplicates):\n- ${existingTitles.slice(0, 30).join('\n- ')}`
      : '',
    `RAW SIGNALS (LAST 30 DAYS):\n${signalText}`,
    'Synthesize 4 to 6 clear, distinct, non-sarcastic cards across skills, techniques, terms, and hot IT topics. Follow all /humanizer rules and avoid em dashes.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: HUMANIZER_SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.5,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  let lastError = 'Gemini request failed';
  let sawQuota = false;
  let sawOverloaded = false;
  let quotaRetries = 0;
  let callsMade = 0;

  for (const model of modelChain) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    callsMade++;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastError = `${model}: ${isAbort ? 'timed out after 18s' : 'network error'}`;
      sawOverloaded = true;
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const lower = errText.toLowerCase();
      if (res.status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
        sawQuota = true;
        quotaRetries++;
        lastError = `${model} (429): quota exceeded`;
        // Try at most 1 alternate model on 429, then stop immediately to avoid wasting free RPD/RPM
        if (quotaRetries <= 1) continue;
        break;
      }
      if (res.status === 503 || lower.includes('high demand') || lower.includes('overloaded')) {
        sawOverloaded = true;
      }
      lastError = `${model} (${res.status}): ${errText.slice(0, 140)}`;
      if ([404, 500, 503].includes(res.status)) {
        continue;
      }
      return { items: null, status: 'error', message: lastError, callsMade };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
    };

    const parts = data.candidates?.[0]?.content?.parts || [];
    const textPart = parts.find((p) => !p.thought && typeof p.text === 'string') ?? parts.at(-1);
    const rawText = textPart?.text;
    if (!rawText) continue;

    let parsed: GeminiCardPayload;
    try {
      parsed = JSON.parse(rawText) as GeminiCardPayload;
    } catch {
      lastError = `${model}: returned invalid JSON`;
      continue;
    }
    if (!Array.isArray(parsed.items)) continue;

    return {
      modelUsed: model,
      status: 'ok',
      message: `${model} healthy.`,
      callsMade,
      items: parsed.items.map((item) =>
        sanitizeCard({
          slug: slugify(item.category, item.title),
          category: item.category,
          title: item.title,
          sharp: item.sharp,
          simple: item.simple,
          tags: item.tags || [],
          sources: item.sources || [],
          installCmd: item.installCmd || '',
          primaryUrl: item.primaryUrl || '',
          sourcePlatform: item.sourcePlatform || 'Web',
          engagementScore: item.engagementScore || 60,
        })
      ),
    };
  }

  if (sawQuota) {
    return {
      items: null,
      status: 'quota_exceeded',
      message: 'Gemini free quota hit (429 RESOURCE_EXHAUSTED). Resets at midnight Pacific Time.',
      callsMade,
    };
  }
  if (sawOverloaded) {
    return {
      items: null,
      status: 'overloaded',
      message: 'Gemini servers were temporarily busy (503). Next sync will retry automatically.',
      callsMade,
    };
  }
  return { items: null, status: 'error', message: lastError, callsMade };
}

function classifyHeuristic(signal: RawSignalRow): FeedCategory {
  const hay = `${signal.title} ${signal.snippet} ${signal.url}`.toLowerCase();
  if (
    signal.platform === 'GitHub' ||
    hay.includes('skill.md') ||
    hay.includes('mcp') ||
    hay.includes('github.com/') ||
    hay.includes('cli')
  ) {
    return 'skill';
  }
  if (
    hay.includes('how to') ||
    hay.includes('pattern') ||
    hay.includes('context') ||
    hay.includes('eval') ||
    hay.includes('memory') ||
    hay.includes('workflow') ||
    hay.includes('prompt')
  ) {
    return 'technique';
  }
  if (
    hay.includes('what is') ||
    hay.includes('meaning') ||
    hay.includes('definition') ||
    hay.includes('engineering') ||
    hay.includes('protocol')
  ) {
    return 'term';
  }
  return 'topic';
}

function heuristicFallback(signals: RawSignalRow[]): NewFeedItemInput[] {
  return signals.slice(0, 5).map((sig) => {
    const category = classifyHeuristic(sig);
    const repoMatch = sig.url.match(/github\.com\/([^/]+\/[^/?#]+)/i);
    const installCmd = repoMatch ? `git clone https://github.com/${repoMatch[1]}.git` : '';
    const cleanSnippet = stripEmDashes(sig.snippet || sig.title);

    return sanitizeCard({
      slug: slugify(category, sig.title),
      category,
      title: sig.title.slice(0, 96),
      sharp: {
        headline: `Active discussion on ${sig.platform} (score ${sig.score}).`,
        summary: cleanSnippet.slice(0, 260),
        hype: `This post gained traction on ${sig.platform} over the last 30 days.`,
        reality:
          'Raw source summary shown while AI synthesis is disabled in local development.',
        whyCare: 'Live signal collected from the last 30 days. Open the linked thread to read the full discussion.',
      },
      simple: {
        summary: `A recent post from ${sig.platform}: ${cleanSnippet.slice(0, 180)}`,
        analogy: 'This is a raw headline clipped straight from the source before the plain-English summary is generated.',
        tldr: 'Open the linked discussion for the full context while AI synthesis is unavailable.',
      },
      tags: [sig.platform.split(' ')[0].toLowerCase(), category, 'live'],
      sources: [{ title: sig.title.slice(0, 90), url: sig.url, platform: sig.platform, score: sig.score }],
      installCmd,
      primaryUrl: sig.url,
      sourcePlatform: sig.platform,
      engagementScore: Math.max(40, Math.min(99, sig.score)),
    });
  });
}

export async function synthesizeSignals(
  signals: RawSignalRow[],
  knownTitles: string[],
  existingTitles: string[],
  env: Env
): Promise<{
  items: NewFeedItemInput[];
  deferRetry: boolean;
  mode: 'gemini' | 'heuristic';
  geminiStatus: GeminiStatus;
  geminiStatusMessage: string;
  callsMade: number;
  note: string;
}> {
  const hasKey = Boolean(env.GEMINI_API_KEY?.trim());
  if (signals.length === 0) {
    return {
      items: [],
      deferRetry: false,
      mode: hasKey ? 'gemini' : 'heuristic',
      geminiStatus: hasKey ? 'ok' : 'missing',
      geminiStatusMessage: hasKey ? 'Ready.' : 'Gemini API key is not configured.',
      callsMade: 0,
      note: 'No new raw signals found.',
    };
  }

  if (hasKey) {
    try {
      const result = await runGeminiSynthesis(signals, knownTitles, existingTitles, env);
      if (result.items && result.items.length > 0) {
        return {
          items: result.items,
          deferRetry: false,
          mode: 'gemini',
          geminiStatus: 'ok',
          geminiStatusMessage: result.message,
          callsMade: result.callsMade,
          note: `${result.modelUsed} synthesized ${result.items.length} humanized cards from ${signals.length} signals.`,
        };
      }
      // Transient Gemini failure/quota limit: keep raw_signals unprocessed and skip publishing raw fallback cards
      const safeMessage =
        result.status === 'quota_exceeded'
          ? 'Gemini free quota reached (429). Signals queued for the next sync after midnight PT reset.'
          : result.status === 'overloaded'
            ? 'Gemini servers were temporarily busy (503). Signals kept queued for the next sync.'
            : 'Gemini synthesis was temporarily unavailable. Signals kept queued for retry.';
      return {
        items: [],
        deferRetry: true,
        mode: 'gemini',
        geminiStatus: result.status,
        geminiStatusMessage: safeMessage,
        callsMade: result.callsMade,
        note: safeMessage,
      };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unknown Gemini error';
      console.error(`[gemini] synthesis threw: ${rawMsg.slice(0, 180)}`);
      return {
        items: [],
        deferRetry: true,
        mode: 'gemini',
        geminiStatus: 'error',
        geminiStatusMessage: 'Gemini synthesis failed temporarily. Signals kept queued for retry.',
        callsMade: 1,
        note: 'Gemini synthesis failed temporarily. Signals kept queued for the next sync.',
      };
    }
  }

  const fallback = heuristicFallback(signals);
  return {
    items: fallback,
    deferRetry: false,
    mode: 'heuristic',
    geminiStatus: 'missing',
    geminiStatusMessage: 'Gemini API key is not configured.',
    callsMade: 0,
    note: `Collected ${signals.length} live signals (local heuristic mode).`,
  };
}
