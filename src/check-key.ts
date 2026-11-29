// Tiny smoke test: proves the API key loads from .env and works.
// Costs a fraction of a cent. Never prints the key.
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

try {
  const msg = await client.messages.create({
    model: "claude-sonnet-5-5",
    max_tokens: 16,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: "Reply with: ok" }],
  });
  console.log("key ok - stop_reason:", msg.stop_reason, "- tokens in/out:", msg.usage.input_tokens, msg.usage.output_tokens);
} catch (err) {
  if (err instanceof Anthropic.APIError) {
    console.error("key check failed:", err.constructor.name, err.status ?? "");
  } else {
    console.error("key check failed:", (err as Error).name);
  }
  process.exit(1);
}
