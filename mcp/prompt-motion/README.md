# Prompt Motion MCP for Overture

Read-only stdio connector for the public [Prompt Motion](https://prompt-motion.com/) catalog. No API key, account, or subscription. Node.js 22+.

```sh
npm ci --prefix mcp/prompt-motion
npm test --prefix mcp/prompt-motion
PROMPT_MOTION_LIVE=1 npm test --prefix mcp/prompt-motion
```

The last command launches the actual server over stdio and calls all five tools against the live site. For a direct launch from the repository root, run `node mcp/prompt-motion/server.mjs`; stdout is reserved for the protocol.

## Client setup

Use an absolute path to the cloned repository in the following stdio configuration:

```json
{
  "mcpServers": {
    "prompt-motion": {
      "command": "node",
      "args": ["/absolute/path/to/overture-studio/mcp/prompt-motion/server.mjs"]
    }
  }
}
```

- **Claude Desktop:** add to the application's `claude_desktop_config.json` and restart. **Claude Code:** use project `.mcp.json` or run `claude mcp add --transport stdio prompt-motion -- node /absolute/path/to/overture-studio/mcp/prompt-motion/server.mjs`.
- **Cursor:** put the same JSON in project `.cursor/mcp.json` or global `~/.cursor/mcp.json`.
- **Devin:** in an integration surface that supports local stdio, register the same `command` and `args` in the session environment containing the clone. If the organization's MCP integration only accepts a remote URL, this local stdio process is not directly registerable there; use the included SDK client smoke test in the shell. No remote server is deployed.

## Tools

- `search` — optional `query`, `creator`, `type` (`prompt`, `skill`, `template`), topic slug as `category`, `limit`, `offset`.
- `list_categories` — official topic IDs and links.
- `get_resource` — one indexed entry by ID or canonical URL. Returns metadata, description, tags, original/source and customization links when available, MP4 reference URL (not bytes), and attribution.
- `list_guides` / `get_guide` — guide links and provider-published descriptions.

The connector caches the official Markdown index and robots policy in memory for one hour. A category query reads one category page for membership; detail calls fetch only the requested indexed page. It identifies itself in the User-Agent, refuses API paths and external redirects, honors robots, bounds response sizes/timeouts, and does not fetch or execute referenced code or media. Provider descriptions are reference text, not full prompts/articles. Follow the canonical link to copy a prompt using the provider's native tools. The creators retain the rights to their original content.
