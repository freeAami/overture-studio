import { load } from 'cheerio';
import robotsParser from 'robots-parser';

const origin = 'https://prompt-motion.com';
const agent = 'OverturePromptMotionMCP';
const ttl = 60 * 60 * 1000;
const maxBytes = 2_000_000;
const attribution = creator => creator ? creator + ' via Prompt Motion' : 'Prompt Motion';

function permittedUrl(value, base = origin) {
  const url = new URL(value, base);
  if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
      !/^\/[a-z0-9./-]*$/i.test(url.pathname) || /^\/api(?:\/|$)/i.test(url.pathname)) {
    throw new Error('Not a public Prompt Motion reference URL.');
  }
  return url.href;
}

function idFor(url) {
  return new URL(url).pathname.slice(1).replace(/\/$/, '');
}

export function parseIndex(markdown) {
  let section = '';
  const catalog = new Map(), categories = [], guides = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) section = line.slice(3).trim();
    const match = /^- \[(.+)\]\((https:\/\/prompt-motion\.com\/[^ )]+)\)(?:: (.*))?$/.exec(line);
    if (!match) continue;
    const [, title, raw, remainder = ''] = match;
    let canonicalUrl;
    try { canonicalUrl = permittedUrl(raw); } catch { continue; }
    const id = idFor(canonicalUrl);
    if (section === 'Topics' && id.startsWith('tags/')) {
      categories.push({ id: id.slice(5), title, description: remainder, canonicalUrl, attribution: attribution() });
    } else if (section === 'Guides' && id.startsWith('blog/')) {
      guides.push({ id, title, description: remainder, canonicalUrl, attribution: attribution() });
    } else if (section === 'Templates' && id.startsWith('templates/')) {
      catalog.set(id, { id, title, type: 'template', creator: 'Prompt Motion', canonicalUrl, attribution: attribution() });
    } else if (section === 'Videos') {
      const author = /^by (.+), (prompt|skill)$/.exec(remainder);
      if (author) {
        const [, creator, type] = author;
        catalog.set(id, { id, title, type, creator, canonicalUrl, attribution: attribution(creator) });
      }
    }
  }
  if (!catalog.size || !categories.length || !guides.length) throw new Error('Unexpected Prompt Motion index format.');
  return { catalog, categories, guides };
}

function cached(loadValue, now) {
  let value, expires = 0, pending;
  return async () => {
    if (value && now() < expires) return value;
    pending ??= (async () => {
      try {
        value = await loadValue();
        expires = now() + ttl;
        return value;
      } finally {
        pending = undefined;
      }
    })();
    return pending;
  };
}

function schema($) {
  return $('script[type="application/ld+json"]').toArray().flatMap(node => {
    try {
      const parsed = JSON.parse($(node).text());
      return Array.isArray(parsed) ? parsed : parsed['@graph'] ?? [parsed];
    } catch {
      return [];
    }
  }).filter(item => item && typeof item === 'object');
}

function normalize(value) {
  return value.toLowerCase().normalize('NFKC').replace(/^@/, '').trim();
}

function safeLink(raw, base, origins) {
  if (!raw) return undefined;
  try {
    const url = new URL(raw, base);
    if (origins.includes(url.origin) && !url.username && !url.password) return url.href;
  } catch { /* Ignore malformed source links. */ }
}

export function createCatalog({ fetcher = fetch, now = Date.now } = {}) {
  let blockedUntil = 0;
  async function fetchText(value) {
    const url = permittedUrl(value);
    if (now() < blockedUntil) throw new Error('Prompt Motion denied or rate-limited requests. Try again later.');
    const response = await fetcher(url, {
      headers: { 'User-Agent': agent + '/1.0 (read-only reference client)' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429 || response.status === 403 || response.status === 401) {
        const retry = response.headers.get('retry-after');
        const delay = /^\d+$/.test(retry ?? '') ? Number(retry) * 1000 : Date.parse(retry) - now();
        blockedUntil = now() + Math.max(60_000, Number.isFinite(delay) ? delay : 0);
      }
      throw new Error('Prompt Motion returned HTTP ' + response.status + '.');
    }
    const decoder = new TextDecoder();
    let bytes = 0, body = '';
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) throw new Error('Prompt Motion response exceeds the size limit.');
      body += decoder.decode(chunk, { stream: true });
    }
    return body + decoder.decode();
  }
  const robots = cached(async () => {
    const url = origin + '/robots.txt';
    return robotsParser(url, await fetchText(url));
  }, now);
  async function read(url) {
    const safe = permittedUrl(url);
    if ((await robots()).isAllowed(safe, agent) !== true) throw new Error('Blocked by Prompt Motion robots.txt.');
    return fetchText(safe);
  }
  const index = cached(async () => parseIndex(await read(origin + '/llms.txt')), now);

  function lookup(records, input) {
    const id = input.startsWith('https://') ? idFor(permittedUrl(input)) : input;
    const entry = records.find(item => item.id === id);
    if (!entry) throw new Error('Not found in the public Prompt Motion index.');
    return entry;
  }

  function detail(entry, html) {
    const $ = load(html);
    const main = $('main').first();
    const data = schema($).find(item => /^(VideoObject|Article|BlogPosting)$/.test(item['@type']));
    const tags = [...new Set(main.find('a[href^="/tags/"]').map((_, link) => $(link).text().trim()).get())];
    const links = main.find('a[href]').map((_, link) => $(link).attr('href')).get();
    const sourceUrl = links.map(href => safeLink(href, entry.canonicalUrl, ['https://x.com', 'https://twitter.com'])).find(url => url && /\/status\/\d+/.test(url));
    const skillUrl = links.map(href => safeLink(href, entry.canonicalUrl, ['https://github.com'])).find(Boolean);
    const customizeUrl = links.map(href => safeLink(href, entry.canonicalUrl, [origin])).find(url =>
      url && /^(?:\/customize\/|\/templates\/[^/]+\/customize$)/.test(new URL(url).pathname));
    const description = entry.description || data?.description || $('meta[name="description"]').attr('content') || null;
    return {
      ...entry,
      title: main.find('h1').first().text().trim() || entry.title,
      creator: entry.creator ?? 'Prompt Motion',
      creatorName: data?.creator?.name,
      categories: tags,
      description,
      videoUrl: safeLink(data?.contentUrl ?? main.find('video[src]').first().attr('src'), entry.canonicalUrl, ['https://media.prompt-motion.com']) ?? null,
      sourceUrl, skillUrl, customizeUrl,
      rights: 'Reference only. Full prompts, videos, code and articles are not mirrored; check the original creator’s terms.'
    };
  }

  return {
    async search({ query = '', category, creator, type, limit = 20, offset = 0 } = {}) {
      const { catalog, categories } = await index();
      const terms = normalize(query).split(/\s+/).filter(Boolean);
      let matched = [...catalog.values()].filter(entry =>
        (!type || type === entry.type) &&
        (!creator || normalize(entry.creator).includes(normalize(creator))) &&
        terms.every(term => normalize(entry.title + ' ' + entry.creator + ' ' + entry.id).includes(term)));
      if (category) {
        const topic = categories.find(item => item.id === normalize(category));
        if (!topic) throw new Error('Unknown category: use an ID from list_categories.');
        const $ = load(await read(topic.canonicalUrl));
        const listing = schema($).find(item => item['@type'] === 'CollectionPage')?.mainEntity?.itemListElement;
        if (!Array.isArray(listing)) throw new Error('Unexpected Prompt Motion category format.');
        const urls = new Set(listing.map(item => item.url));
        matched = matched.filter(item => urls.has(item.canonicalUrl));
      }
      return { total: matched.length, results: matched.slice(offset, offset + limit), canonicalUrl: origin + '/', attribution: attribution() };
    },
    async listCategories() {
      return (await index()).categories;
    },
    async getResource({ id }) {
      const entry = lookup([...(await index()).catalog.values()], id);
      return detail(entry, await read(entry.canonicalUrl));
    },
    async listGuides() {
      return (await index()).guides;
    },
    async getGuide({ id }) {
      const entry = lookup((await index()).guides, id);
      return detail(entry, await read(entry.canonicalUrl));
    }
  };
}
