# Step 1: an agent loop with no framework

## What you build

A command-line agent. You ask it a question, and it:

1. sends the question to Claude along with two tools, `web_search` and `fetch_page`;
2. runs whatever tool Claude asks for and sends back the result;
3. repeats until Claude says it is done;
4. prints the answer with its sources, then prints the cost.

```
npm run agent -- "What changed in Next.js 15?"
```

The starting file is `src/agent.ts`. The search and page-fetch helpers already work. **You write three parts:** the tool dispatch (TODO 1), the cost math (TODO 2) and the loop (TODO 3).

## The concepts, in plain English

**Messages API.** Every call to Claude sends the *whole* conversation as a list of messages (`user`, `assistant`, `user`, ...). Claude has no memory between calls. Your `messages` array *is* the memory.

**Tools.** A tool is a promise to Claude: "if you ask for this by name with these inputs, I will run it and tell you the result." You describe each tool with a name, a description and a JSON Schema (see `tools` in `agent.ts`). Claude never runs anything itself. It only *asks*.

**tool_use and tool_result.** When Claude wants a tool, its reply has `stop_reason: "tool_use"` and one or more `tool_use` blocks, each with an `id`, a `name` and an `input`. You run the tool, then send back a `user` message that contains a `tool_result` block carrying the **same** `tool_use_id`. That id is how Claude matches the answer to the question.

**The loop.** That is the whole agent:

```
loop:
  response = call Claude(messages, tools)
  add response.content to messages as the assistant turn
  if stop_reason == "tool_use": run the tools, add the results as the user turn, go again
  if stop_reason == "end_turn": print the answer, stop
```

Frameworks like LangChain and LangGraph wrap exactly this loop.

**Parallel tool calls.** Claude may ask for several tools in one reply (for example, three `fetch_page` calls). Run them all and send back **all** the results in **one** user message.

**Errors are data.** If a page fails to load, do not crash. Send back a `tool_result` with `is_error: true` and the error text. Claude will try another link.

**Thinking.** Claude Sonnet 5.5 thinks before it answers. Some replies include `thinking` blocks. You don't need to read them, but you must keep them: push `response.content` back unchanged.

**Tokens and cost.** Every response has `usage.input_tokens` and `usage.output_tokens`. Because you resend the whole conversation on each turn, input tokens grow with every loop. That is why fetched pages are cut to 8,000 characters. Price for `claude-sonnet-5-5` (from [Anthropic's pricing page](https://platform.claude.com/docs/en/about-claude/pricing), checked 2026-11-29): **$2 per million input tokens and $10 per million output tokens**. A question like the Next.js one should cost a few cents.

**Effort.** `output_config: { effort: "low" | "medium" | "high" }` trades thoroughness for tokens. Start at `"medium"`.

## How to run

```bash
cd ~/projects/research-agent
npm run search:up        # start SearXNG (it also restarts with Docker on its own)
npm run search:test      # should print a result count and 3 URLs
npm run check-key        # tiny paid call, about $0.0001, prints "key ok"
npm run typecheck        # TypeScript check
npm run agent -- "What changed in Next.js 15?"
```

Your API key is loaded from `.env`, a link to `~/.config/research-agent/.env`. Do not paste it anywhere, and do not print `process.env`.

## Suggested order

1. **TODO 1, tool dispatch.** Use `switch (block.name)` to call `webSearch` or `fetchPage`, and wrap the call in `try/catch`.
2. **TODO 3, the loop.** Follow the comments 3a to 3e. Delete the `break` and the `void ...` line when it is real.
3. **TODO 2, cost.** Add up usage after every call, then multiply by the prices.
4. Run it. Read the `-> web_search(...)` lines to watch the agent think in steps.

Stuck? Print `JSON.stringify(response.content, null, 2)` once and look at the real shape.

## Done when (from the plan)

> It answers "What changed in Next.js 15?" with **three cited links**, and **prints its cost**.

Check:

- [ ] `npm run agent -- "What changed in Next.js 15?"` ends with a "Sources:" list of at least 3 real URLs that it actually fetched.
- [ ] The last line shows the tokens and a non-zero cost in dollars.
- [ ] A dead link does not crash the run.
- [ ] `npm run typecheck` passes.

## Later, not now

These are in the plan's learning list, and are good follow-ups once the basic loop works:

- **Streaming:** `client.messages.stream(...)` with `.on("text", ...)` prints the answer as it arrives.
- **Structured output:** ask for the final answer as JSON, `{ answer, sources[] }`.
- **Refusal fallbacks:** if Claude refuses, the API can retry on another model for you. Not needed for this step.
