# research-agent

A learning project by [mituso89](https://github.com/mituso89): building a command-line research agent on Claude, step by step, starting with no framework.

> **Work in progress.** The agent loop in `src/agent.ts` is intentionally unfinished: each step is built by hand as part of the learning plan.

## The plan

1. An agent loop with no framework
2. RAG with Postgres and pgvector
3. LangGraph for the agent's steps
4. Evals and tracing
5. Ship it
6. (optional) Give back

## Run step 1

Needs Node.js, Docker, and an Anthropic API key. See [STEP-1.md](STEP-1.md) for setup and details.

```bash
npm install
npm run search:up        # start the local SearXNG search
npm run search:test      # check search works
npm run check-key        # check the API key
npm run agent -- "What changed in Next.js 15?"
```
