import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createCatalog } from './catalog.mjs';

const catalog = createCatalog();
const server = new McpServer({ name: 'overture-prompt-motion', version: '1.0.0' });
const id = z.string().min(1).max(250).describe('Identifier or canonical URL from a list or search result');

function tool(name, description, inputSchema, handler) {
  server.registerTool(name, {
    description,
    inputSchema,
    annotations: { readOnlyHint: true, openWorldHint: true }
  }, async input => {
    try {
      const data = await handler(input);
      return { content: [{ type: 'text', text: JSON.stringify(data) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });
}

tool('search', 'Search public Prompt Motion reference metadata. For category filtering use a list_categories ID.', {
  query: z.string().max(160).optional(),
  category: z.string().max(60).optional(),
  creator: z.string().max(80).optional(),
  type: z.enum(['prompt', 'skill', 'template']).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  offset: z.number().int().min(0).optional()
}, catalog.search);
tool('list_categories', 'List public topic IDs and links.', {}, catalog.listCategories);
tool('get_resource', 'Read one public prompt, template or skill page for its description, credit and reference links. Does not copy its full brief.', { id }, catalog.getResource);
tool('list_guides', 'List public guide titles, summaries and links.', {}, catalog.listGuides);
tool('get_guide', 'Read one public guide reference. Does not mirror the full article.', { id }, catalog.getGuide);
await server.connect(new StdioServerTransport());
