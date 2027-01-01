import { pickRotatingTopics } from '../shared/watchlist';
import type { RawSignalInput } from './types';

const FETCH_TIMEOUT_MS = 8500;

async function fetchJsonWithTimeout<T>(
  url: string,
  sourceLabel: string,
  headers: Record<string, string> = {}
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'WaitWhat-PWA/1.0 (+https://github.com/vibe-with-wyn/wait-what)',
        Accept: 'application/json',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[collector] ${sourceLabel} HTTP ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 80) : 'fetch error';
    console.warn(`[collector] ${sourceLabel} failed: ${msg}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function thirtyDaysAgoUnix(): number {
  return Math.floor((Date.now() - 30 * 24 * 60 * 60 * 1000) / 1000);
}

function thirtyDaysAgoIsoDate(): string {
  return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function fetchHackerNews(topics: string[]): Promise<RawSignalInput[]> {
  const since = thirtyDaysAgoUnix();
  const queries = topics.slice(0, 4);
  const results: RawSignalInput[] = [];

  await Promise.all(
    queries.map(async (topic) => {
      const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&tags=story&numericFilters=created_at_i>${since},points>15&hitsPerPage=6`;
      const data = await fetchJsonWithTimeout<{
        hits?: Array<{
          objectID: string;
          title?: string;
          url?: string;
          points?: number;
          num_comments?: number;
          created_at?: string;
          story_text?: string;
        }>;
      }>(url, `hn:${topic.slice(0, 24)}`);

      if (!data?.hits) return;
      for (const hit of data.hits) {
        if (!hit.title) continue;
        const targetUrl = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
        const points = hit.points ?? 0;
        const comments = hit.num_comments ?? 0;
        results.push({
          url: targetUrl,
          title: hit.title,
          snippet:
            hit.story_text?.replace(/<[^>]+>/g, ' ').slice(0, 320) ||
            `${points} points and ${comments} comments on Hacker News for query "${topic}".`,
          platform: 'Hacker News',
          score: points + Math.round(comments * 0.7),
          publishedAt: hit.created_at || new Date().toISOString(),
        });
      }
    })
  );

  return results;
}

async function fetchGitHubRepos(topics: string[], githubToken?: string): Promise<RawSignalInput[]> {
  const sinceDate = thirtyDaysAgoIsoDate();
  const repoQueries = [
    `SKILL.md OR "agent-skills" pushed:>${sinceDate}`,
    `("mcp-server" OR "coding-agent" OR "ai-agent") stars:>40 pushed:>${sinceDate}`,
  ];
  if (topics[0]) {
    repoQueries.push(`${topics[0]} pushed:>${sinceDate}`);
  }

  const ghHeaders: Record<string, string> = { Accept: 'application/vnd.github+json' };
  if (githubToken?.trim()) {
    ghHeaders.Authorization = `Bearer ${githubToken.trim()}`;
  }

  const results: RawSignalInput[] = [];
  await Promise.all(
    repoQueries.slice(0, 3).map(async (q, idx) => {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=8`;
      const data = await fetchJsonWithTimeout<{
        items?: Array<{
          full_name: string;
          html_url: string;
          description?: string;
          stargazers_count?: number;
          language?: string;
          topics?: string[];
          pushed_at?: string;
        }>;
      }>(url, `github:q${idx + 1}`, ghHeaders);

      if (!data?.items) return;
      for (const repo of data.items) {
        const stars = repo.stargazers_count ?? 0;
        const topicList = (repo.topics || []).slice(0, 4).join(', ');
        results.push({
          url: repo.html_url,
          title: `${repo.full_name}: ${repo.description || 'Agent tooling repository'}`,
          snippet: [
            repo.description || '',
            `Stars: ${stars}.`,
            repo.language ? `Language: ${repo.language}.` : '',
            topicList ? `Topics: ${topicList}.` : '',
          ]
            .filter(Boolean)
            .join(' '),
          platform: 'GitHub',
          score: Math.min(500, Math.round(Math.log10(stars + 10) * 85)),
          publishedAt: repo.pushed_at || new Date().toISOString(),
        });
      }
    })
  );

  return results;
}

async function fetchReddit(): Promise<RawSignalInput[]> {
  const url = 'https://www.reddit.com/r/LocalLLaMA+ClaudeAI+AI_Agents+ExperiencedDevs/top.json?t=month&limit=14';
  const data = await fetchJsonWithTimeout<{
    data?: {
      children?: Array<{
        data?: {
          title?: string;
          permalink?: string;
          url?: string;
          selftext?: string;
          score?: number;
          num_comments?: number;
          subreddit?: string;
          created_utc?: number;
        };
      }>;
    };
  }>(url, 'reddit');

  if (!data?.data?.children) return [];
  const results: RawSignalInput[] = [];

  for (const child of data.data.children) {
    const p = child.data;
    if (!p?.title || !p.permalink) continue;
    const postUrl = `https://www.reddit.com${p.permalink}`;
    results.push({
      url: postUrl,
      title: p.title,
      snippet:
        (p.selftext || '').replace(/\s+/g, ' ').slice(0, 340) ||
        `r/${p.subreddit || 'tech'} thread with ${p.score ?? 0} upvotes and ${p.num_comments ?? 0} comments.`,
      platform: `Reddit r/${p.subreddit || 'tech'}`,
      score: Math.round((p.score ?? 0) * 0.4 + (p.num_comments ?? 0) * 0.8),
      publishedAt: p.created_utc ? new Date(p.created_utc * 1000).toISOString() : new Date().toISOString(),
    });
  }

  return results;
}

async function fetchBluesky(): Promise<RawSignalInput[]> {
  const q = 'agent skills OR "SKILL.md" OR "coding agent" OR "MCP server"';
  const url = `https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(q)}&sort=top&limit=10`;
  const data = await fetchJsonWithTimeout<{
    posts?: Array<{
      uri: string;
      author?: { handle?: string };
      record?: { text?: string; createdAt?: string };
      likeCount?: number;
      repostCount?: number;
      replyCount?: number;
    }>;
  }>(url, 'bluesky');

  if (!data?.posts) return [];
  const results: RawSignalInput[] = [];

  for (const post of data.posts) {
    const text = (post.record?.text || '').replace(/\s+/g, ' ').trim();
    if (text.length < 30) continue;
    const rkey = post.uri.split('/').pop() || '';
    const handle = post.author?.handle || 'bsky.social';
    const postUrl = `https://bsky.app/profile/${handle}/post/${rkey}`;
    const engagement = (post.likeCount ?? 0) + (post.repostCount ?? 0) * 2 + (post.replyCount ?? 0);

    results.push({
      url: postUrl,
      title: text.slice(0, 120),
      snippet: text.slice(0, 360),
      platform: 'Bluesky',
      score: engagement,
      publishedAt: post.record?.createdAt || new Date().toISOString(),
    });
  }

  return results;
}

export async function collectLiveSignals(
  topics: string[],
  opts: { githubToken?: string } = {}
): Promise<RawSignalInput[]> {
  // Rotate 4 topics per day so all 12 curated topics stay covered without exceeding free-tier limits
  const activeTopics = pickRotatingTopics(topics, 4);

  const [hn, gh, reddit, bsky] = await Promise.all([
    fetchHackerNews(activeTopics),
    fetchGitHubRepos(activeTopics, opts.githubToken),
    fetchReddit(),
    fetchBluesky(),
  ]);

  const seen = new Set<string>();
  const merged = [...hn, ...gh, ...reddit, ...bsky]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .filter((item) => {
      const key = item.url.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return merged.slice(0, 36);
}
