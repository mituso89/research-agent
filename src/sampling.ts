import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
const RUNS = 20;

const prompts = {
  original: "Give one name for a coffee shop at a highway rest stop. Name only.",
  consistent:
    "Choose a name for a coffee shop at a highway rest stop. Pick exactly one name from this list: " +
    "Pit Stop Brew, The Daily Brew, Road Bean, Halfway Cup. Reply with the name only, no punctuation.",
  varied:
    "Give 5 different, creative names for a coffee shop at a highway rest stop. " +
    "Each name must use a different idea (travel, time of day, nature, local food, humour). " +
    "One name per line, names only.",
};

async function ask(prompt: string) {
  const r = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 80,
    messages: [{ role: "user", content: prompt }],
  });
  const text = r.content.find((b) => b.type === "text");
  return text?.type === "text" ? text.text.trim() : "";
}

for (const [label, prompt] of Object.entries(prompts)) {
  const answers = await Promise.all(Array.from({ length: RUNS }, () => ask(prompt)));
  const names = label === "varied" ? answers.flatMap((a) => a.split("\n").map((n) => n.trim()).filter(Boolean)) : answers;
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`\n${label}: ${names.length} names, ${counts.size} distinct`);
  for (const [name, n] of top) console.log(`  ${n}x ${name}`);
}
