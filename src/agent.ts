// Step 1: an agent loop with no framework.
// Run: npm run agent -- "What changed in Next.js 15?"
//
// The helpers at the top work already. The parts marked TODO are yours:
// the loop, the tool dispatch, and the cost math. See STEP-1.md.

import Anthropic from "@anthropic-ai/sdk";

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const MODEL = "claude-haiku-5-5"; // cheap and capable; change later if you want
const MAX_TURNS = 10; // safety stop so a confused loop cannot run forever
const SEARXNG_URL = "http://127.0.0.1:8888"; // started by `npm run search:up`

// Price per 1 million tokens, USD, for prompts up to 100k tokens.
// Source: https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-21).
const PRICES = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-sonnet-5-5": { input: 2.0, output: 10.0, cacheRead: 0.1 },
} as const;
const PRICE_PER_MTOK = PRICES[MODEL];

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
  try {
    let content: string;
    if (block.name === "web_search") {
      const { query } = block.input as { query: string };
      content = JSON.stringify(await webSearch(query));
    } else if (block.name === "fetch_page") {
      const { url } = block.input as { url: string };
      content = await fetchPage(url);
    } else {
      throw new Error(`Unknown tool: ${block.name}`);
    }
    return { type: "tool_result", tool_use_id: block.id, content };
  } catch (err) {
    return {
      type: "tool_result",
      tool_use_id: block.id,
      content: `Error: ${(err as Error).message}`,
      is_error: true,
    };
  }
}

// ---------------------------------------------------------------------------
// TODO 2: cost
// Turn the usage numbers into dollars. Hint: tokens / 1_000_000 * price.
// usage.cache_read_input_tokens can be null; treat null as 0.
// ---------------------------------------------------------------------------

type Totals = { input: number; output: number; cacheRead: number };

function costUsd(totals: Totals): number {
  // TODO: use PRICE_PER_MTOK
    return (
      (totals.input / 1_000_000) * PRICE_PER_MTOK.input +
      (totals.output / 1_000_000) * PRICE_PER_MTOK.output +
      (totals.cacheRead / 1_000_000) * PRICE_PER_MTOK.cacheRead
    );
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
    const response = await client.messages.create({
        model: MODEL, max_tokens: 16000, system: SYSTEM_PROMPT, tools, messages,
        output_config: { effort: "medium" },
    });
    totals.input += response.usage.input_tokens;
    totals.output += response.usage.output_tokens;
    totals.cacheRead += response.usage.cache_read_input_tokens ?? 0;
    console.log(`turn ${turn}: ${response.usage.input_tokens} in, ${response.usage.output_tokens} out`);
    
    // TODO 3c: append Claude's reply to the history, ALL of it:
    messages.push({ role: "assistant", content: response.content }); 
    //
    if (response.stop_reason === "tool_use") {
      const toolUses = response.content.filter((b) => b.type === "tool_use");
      const results = await Promise.all(toolUses.map((b) => runTool(b)));
      messages.push({ role: "user", content: results });
      continue;
    }

    if (response.stop_reason === "end_turn") {
      for (const block of response.content) {
        if (block.type === "text") console.log(`\n${block.text}`);
      }
      printCost(totals);
      return;
    }

    console.log(`\nStopped: ${response.stop_reason}`);
    printCost(totals);
    return;
  }

  console.log(`\nStopped after ${MAX_TURNS} turns without a final answer.`);
  printCost(totals);
}

function printCost(totals: Totals) {
  console.log(`\nTokens: ${totals.input} in, ${totals.output} out. Cost: $${costUsd(totals).toFixed(4)}`);
}

await main();
