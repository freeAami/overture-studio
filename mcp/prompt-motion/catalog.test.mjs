import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createCatalog, parseIndex } from './catalog.mjs';

const base = 'https://prompt-motion.com';
const markdown = [
  '## Topics',
  '- [Shapes](' + base + '/tags/shapes): Abstract work.',
  '## Guides',
  '- [Making motion](' + base + '/blog/making-motion): A guide.',
  '## Videos',
  '- [Shape [study]](' + base + '/a-b): by @example, prompt',
  '- [UI windows](' + base + '/another): by @someone, skill',
  '- [Not indexed](' + base + '/api/data): by @bad, prompt'
].join('\n');

test('parses index and rejects forbidden routes', () => {
  const index = parseIndex(markdown);
  assert.deepEqual([...index.catalog.keys()], ['a-b', 'another']);
  assert.equal(index.categories[0].id, 'shapes');
  assert.equal(index.guides[0].id, 'blog/making-motion');
});

test('filters by category without fetching entries, caches index and honors robots', async () => {
  const requests = [];
  let time = 0;
  const client = createCatalog({ now: () => time, fetcher: async (url, options) => {
    const path = new URL(url).pathname;
    requests.push(path);
    assert.match(options.headers['User-Agent'], /OverturePromptMotionMCP/);
    assert.equal(options.redirect, 'error');
    if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /api/\nDisallow: /another');
    if (path === '/llms.txt') return new Response(markdown);
    if (path === '/tags/shapes') return new Response('<script type="application/ld+json">' +
      JSON.stringify({ '@type': 'CollectionPage', mainEntity: { itemListElement: [{ url: base + '/a-b' }] } }) + '</script>');
    if (path === '/a-b') return new Response('<main><h1>Shape study</h1><a href="/tags/shapes">Shapes</a>' +
      '<video src="https://media.prompt-motion.com/a.mp4"></video></main>');
    throw Error('Unexpected request: ' + url);
  } });
  const [search, guides] = await Promise.all([client.search({ category: 'shapes', creator: '@exam' }), client.listGuides()]);
  assert.equal(search.total, 1);
  assert.equal(guides[0].description, 'A guide.');
  assert.deepEqual(requests, ['/robots.txt', '/llms.txt', '/tags/shapes']);
  await assert.rejects(client.getResource({ id: 'another' }), /robots/);
  await assert.rejects(client.getResource({ id: base + '/api/data' }), /public/);
  await assert.rejects(client.getResource({ id: 'https://example.com/a-b' }), /public/);
  const item = await client.getResource({ id: 'a-b' });
  assert.deepEqual(item.categories, ['Shapes']);
  assert.equal(item.videoUrl, 'https://media.prompt-motion.com/a.mp4');
  assert.equal(item.attribution, '@example via Prompt Motion');
  time += 3600001;
  await client.listCategories();
  assert.deepEqual(requests, ['/robots.txt', '/llms.txt', '/tags/shapes', '/a-b', '/robots.txt', '/llms.txt']);
});

test('actual stdio tool calls', { skip: process.env.PROMPT_MOTION_LIVE !== '1' }, async () => {
  const client = new Client({ name: 'overture-smoke', version: '1.0.0' });
  const server = fileURLToPath(new URL('./server.mjs', import.meta.url));
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [server] }));
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(item => item.name).sort(), ['get_guide', 'get_resource', 'list_categories', 'list_guides', 'search']);
    const call = async (name, args) => {
      const result = await client.callTool({ name, arguments: args ?? {} });
      assert.ok(!result.isError, result.content[0]?.text);
      return JSON.parse(result.content[0].text);
    };
    const topics = await call('list_categories');
    assert.ok(topics.some(item => item.id === 'product-ui'));
    const search = await call('search', { category: 'product-ui', limit: 6 });
    assert.ok(search.total > 0 && search.results.every(item => item.canonicalUrl && item.attribution));
    const resource = await call('get_resource', { id: search.results[0].id });
    assert.ok(resource.categories.includes('Product UI') && resource.videoUrl && resource.description);
    const guides = await call('list_guides');
    const guide = await call('get_guide', { id: guides[0].id });
    assert.ok(guide.canonicalUrl && guide.description && guide.attribution);
    console.log('Live catalog:', search.total, 'Product UI references;', topics.length, 'topics;', guides.length, 'guides');
  } finally {
    await client.close();
  }
});
