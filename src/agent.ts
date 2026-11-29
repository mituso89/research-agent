// Step 1: an agent loop with no framework.
// Run: npm run agent -- "What changed in Next.js 15?"
//
// The helpers at the top work already. The parts marked TODO are yours:
// the loop, the tool dispatch, and the cost math. See STEP-1.md.

import Anthropic from "@anthropic-ai/sdk";

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const MODEL = "claude-sonnet-5-5"; // cheap and capable; change later if you want
const MAX_TURNS = 10; // safety stop so a confused loop cannot run forever
const SEARXNG_URL = "http://127.0.0.1:8888"; // started by `npm run search:up`

// Price per 1 million tokens, USD, for claude-sonnet-5-5.
// Source: https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-11-29).
const PRICE_PER_MTOK = {
  input: 2.0,
  output: 10.0,
  cacheRead: 0.1, // only matters if you turn on prompt caching later
};

const SYSTEM_PROMPT = `You are a research assistant.
Use web_search to find sources and fetch_page to read them.
Answer only from what you read. End with a "Sources:" list of the URLs you used.`;

// ---------------------------------------------------------------------------
// Tool definitions: this is what Claude sees. The shape is fixed by the API:
// a name, a description (Claude reads it to decide when to call the tool),
// and a JSON Schema for the input.
// ---------------------------------------------------------------------------

const tools: Anthropic.Tool[] = [
  {
    name: "web_search",
    description: "Search the web. Returns a list of results with title, url and snippet.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query" },
      },
      required: ["query"],
    },
  },
  {
    name: "fetch_page",
    description: "Download a web page and return its readable text (truncated).",
    input_schema: {
      type: "object",
      properties: {
        url: { type: "string", description: "The full URL to fetch" },
      },
      required: ["url"],
    },
  },
];

// ---------------------------------------------------------------------------
// Working helpers (you may keep, rewrite, or improve these)
// ---------------------------------------------------------------------------

type SearchResult = { title: string; url: string; snippet: string };

/** Ask the local SearXNG for JSON results. */
async function webSearch(query: string, limit = 5): Promise<SearchResult[]> {
  const url = `${SEARXNG_URL}/search?q=${encodeURIComponent(query)}&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`SearXNG returned ${res.status}`);
  const data = (await res.json()) as { results: { title: string; url: string; content?: string }[] };
  return data.results.slice(0, limit).map((r) => ({
    title: r.title,
    url: r.url,
    snippet: r.content ?? "",
  }));
}

/** Fetch a page and return rough plain text, cut to maxChars so it does not blow up the cost. */
async function fetchPage(url: string, maxChars = 8000): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": "research-agent-learning-project" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > maxChars ? text.slice(0, maxChars) + " …[truncated]" : text;
}

// ---------------------------------------------------------------------------
// TODO 1: tool dispatch
// Given one tool_use block from Claude, run the matching helper and return a
// tool_result block. Hints:
//   - block.name tells you which tool; block.input holds the arguments
//     (type it yourself, e.g. `block.input as { query: string }`).
//   - The result goes back as { type: "tool_result", tool_use_id: block.id, content: "..." }.
//   - content must be a string (JSON.stringify the search results).
//   - If the helper throws, do NOT crash: return the error text with is_error: true,
//     so Claude can try something else.
// ---------------------------------------------------------------------------

async function runTool(block: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> {
  console.log(`  -> ${block.name}(${JSON.stringify(block.input)})`);
  // TODO: replace this placeholder with real dispatch to webSearch / fetchPage.
  void webSearch;
  void fetchPage;
  return {
    type: "tool_result",
    tool_use_id: block.id,
    content: "TODO: tool not implemented yet",
    is_error: true,
  };
}

// ---------------------------------------------------------------------------
// TODO 2: cost
// Turn the usage numbers into dollars. Hint: tokens / 1_000_000 * price.
// usage.cache_read_input_tokens can be null; treat null as 0.
// ---------------------------------------------------------------------------

type Totals = { input: number; output: number; cacheRead: number };

function costUsd(totals: Totals): number {
  // TODO: use PRICE_PER_MTOK
  void totals;
  void PRICE_PER_MTOK;
  return 0;
}

// ---------------------------------------------------------------------------
// TODO 3: the agent loop
// ---------------------------------------------------------------------------

async function main() {
  const question = process.argv.slice(2).join(" ");
  if (!question) {
    console.error('Usage: npm run agent -- "your question"');
    process.exit(1);
  }

  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from .env
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
  const totals: Totals = { input: 0, output: 0, cacheRead: 0 };

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    // TODO 3a: call Claude.
    //   const response = await client.messages.create({
    //     model: MODEL, max_tokens: 16000, system: SYSTEM_PROMPT, tools, messages,
    //     output_config: { effort: "medium" },   // "low" is cheaper, "high" is more thorough
    //   });
    //
    // TODO 3b: add response.usage numbers to totals.
    //
    // TODO 3c: append Claude's reply to the history, ALL of it:
    //   messages.push({ role: "assistant", content: response.content });
    //   (not just the text: the tool_use blocks must be there for the next step)
    //
    // TODO 3d: look at response.stop_reason:
    //   "tool_use" -> find every block with type === "tool_use", run each with runTool,
    //                 and push ONE user message whose content is the array of all results.
    //                 Then `continue` the loop.
    //   "end_turn" -> print the text blocks (type === "text"), print the cost, and return.
    //   anything else ("max_tokens", "refusal", ...) -> print it and stop.
    void client; void turn; void tools; void SYSTEM_PROMPT; void MODEL; void messages; void runTool;
    break; // TODO: remove once the loop is real
  }

  // TODO 3e: if you get here, MAX_TURNS ran out. Say so, and still print the cost.
  console.log(`\nTokens: ${totals.input} in, ${totals.output} out. Cost: $${costUsd(totals).toFixed(4)}`);
}

await main();
