import type { Env, FeedCategory, NewFeedItemInput, RawSignalRow } from './types';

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

function sanitizeCard(item: NewFeedItemInput): NewFeedItemInput {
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
    sources: (item.sources || [])
      .filter((s) => s.url && s.title)
      .map((s) => ({
        title: stripEmDashes(s.title).slice(0, 110),
        url: s.url,
        platform: stripEmDashes(s.platform || 'Web'),
        score: s.score,
      }))
      .slice(0, 3),
    installCmd: stripEmDashes(item.installCmd || ''),
    primaryUrl: item.primaryUrl || item.sources?.[0]?.url || '',
    sourcePlatform: stripEmDashes(item.sourcePlatform || item.sources?.[0]?.platform || 'Web'),
  };
}

const HUMANIZER_SYSTEM_PROMPT = `You are the editor of WaitWhat, a personal tech radar for software engineers tracking AI agent skills, agentic engineering techniques, new tech jargon, and current IT debates.

VOICE & /HUMANIZER RULES (STRICT):
1. Write like a sharp, slightly sarcastic senior developer talking to a coworker over coffee. Dry wit, zero cheerleading, zero corporate PR tone.
2. NEVER use em dashes or en dashes (do not output the characters "\u2014" or "\u2013"). Use colons, commas, parentheses, or short sentences instead.
3. BANNED AI-SLOP WORDS & PATTERNS: delve, tapestry, landscape, game-changer, robust, paramount, beacon, testament, revolutionize, unlock, elevate, seamless, cutting-edge, paradigm shift, in today's fast-paced world, it is worth noting, in conclusion, "it's not just X, it's Y", forced rule-of-three lists, and upbeat cheerleader wrap-ups.
4. Keep hard specifics: real repo names, concrete numbers, real limitations, and honest praise when something actually saves engineering time.
5. Every card MUST include BOTH:
   - "sharp": dry, mildly sarcastic developer briefing with honest Hype vs Reality.
   - "simple": zero-jargon plain English for when the reader clicks "Wait, what?" because they are confused. Include a concrete 1-sentence everyday analogy and a 10-second takeaway.

CATEGORIES:
- "skill": new agent skills (SKILL.md repos), MCP servers, CLI tools, or open-source libraries developers can install/try.
- "technique": new agentic engineering patterns, prompting workflows, context tricks, eval methods, or orchestration patterns.
- "term": newly coined or newly trending tech/agentic buzzwords or concepts people keep repeating.
- "topic": hot IT or AI developer debates where smart people disagree.

OUTPUT QUALITY:
- Pick only the 4 to 6 strongest, distinct insights from the signals. Merge duplicate threads about the same story into one card.
- Skip anything that closely overlaps the user's "ALREADY KNOWN" or "EXISTING" lists.
- Never invent URLs; cite only URLs present in the provided raw signals.`;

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

async function runGeminiSynthesis(
  signals: RawSignalRow[],
  knownTitles: string[],
  existingTitles: string[],
  env: Env
): Promise<NewFeedItemInput[] | null> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const signalText = signals
    .slice(0, 26)
    .map(
      (s, i) =>
        `[${i + 1}] (${s.platform}, score=${s.score}) ${s.title}\nURL: ${s.url}\nSnippet: ${s.snippet.slice(0, 280)}`
    )
    .join('\n\n');

  const userPrompt = [
    knownTitles.length > 0
      ? `ALREADY KNOWN BY USER (skip these topics):\n- ${knownTitles.slice(0, 40).join('\n- ')}`
      : 'ALREADY KNOWN BY USER: None yet.',
    existingTitles.length > 0
      ? `ALREADY IN FEED (avoid repeating):\n- ${existingTitles.slice(0, 40).join('\n- ')}`
      : '',
    `RAW SIGNALS FROM LAST 30 DAYS:\n${signalText}`,
    'Synthesize 4 to 6 crisp, distinct cards across skills, techniques, terms, and hot IT topics. Remember: zero em dashes, zero AI-slop filler.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: HUMANIZER_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.55,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  const parsed = JSON.parse(rawText) as GeminiCardPayload;
  if (!Array.isArray(parsed.items)) return null;

  return parsed.items.map((item) =>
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
  );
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
        headline: `Trending on ${sig.platform} right now (score ${sig.score}).`,
        summary: cleanSnippet.slice(0, 260),
        hype: `Developers on ${sig.platform} pushed this up the feed fast.`,
        reality:
          'Add your free GEMINI_API_KEY in .dev.vars or Cloudflare Secrets so WaitWhat can write full sarcastic Hype vs Reality breakdowns.',
        whyCare: 'Live signal pulled directly from the last 30 days. Open the source thread to inspect the discussion.',
      },
      simple: {
        summary: `A popular recent post from ${sig.platform}: ${cleanSnippet.slice(0, 180)}`,
        analogy: 'Think of this as a raw bulletin note before the editor adds the plain-English commentary.',
        tldr: 'Add a free Gemini API key to unlock automatic jargon-free analogies on every synced card.',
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
): Promise<{ items: NewFeedItemInput[]; mode: 'gemini' | 'heuristic'; note: string }> {
  if (signals.length === 0) {
    return { items: [], mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic', note: 'No new raw signals found.' };
  }

  if (env.GEMINI_API_KEY?.trim()) {
    try {
      const generated = await runGeminiSynthesis(signals, knownTitles, existingTitles, env);
      if (generated && generated.length > 0) {
        return {
          items: generated,
          mode: 'gemini',
          note: `Gemini synthesized ${generated.length} cards from ${signals.length} signals.`,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown Gemini error';
      const fallback = heuristicFallback(signals);
      return {
        items: fallback,
        mode: 'heuristic',
        note: `Gemini failed (${msg.slice(0, 90)}); fell back to live heuristic cards.`,
      };
    }
  }

  const fallback = heuristicFallback(signals);
  return {
    items: fallback,
    mode: 'heuristic',
    note: `Collected ${signals.length} live signals (add GEMINI_API_KEY for full /humanizer synthesis).`,
  };
}
