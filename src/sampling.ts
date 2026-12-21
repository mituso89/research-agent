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
const model = "claude-haiku-5-5"
async function ask(prompt: string) {
  const r = await client.messages.create({
    model: model,
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });
  if (r.stop_reason !== "end_turn") {
    console.warn("stop_reason:", r.stop_reason, "blocks:", r.content.map((b) => b.type).join(","), "output_tokens:", r.usage.output_tokens);
  }
  const text = r.content.find((b) => b.type === "text");
  return text?.type === "text" ? text.text.trim() : "";
}
async function countToken(prompt: string) {
    const msg = { role: "user" as const, content:prompt };
    const counted = await client.messages.countTokens({ model, messages: [msg] });
    return counted
}

function toNames(answer: string) {
  return answer.split("\n").map((n) => n.trim()).filter(Boolean);
}

function report(label: string, names: string[], seconds: number) {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`\n${label}: ${names.length} names, ${counts.size} distinct, ${seconds.toFixed(1)} s`);
  for (const [name, n] of top) console.log(`  ${n}x ${name}`);
}

async function variedWithMemory(runs: number) {
  const used: string[] = [];
  for (let i = 0; i < runs; i++) {
    const prompt =
      prompts.varied + (used.length ? `\nDo not repeat any of these names: ${used.join(", ")}` : "");
    const inputToken =  await countToken(prompt)
    console.log(inputToken)
    used.push(...toNames(await ask(prompt)));
  }
  return used;
}

for (const [label, prompt] of Object.entries(prompts)) {
  const start = Date.now();
  const answers = await Promise.all(Array.from({ length: RUNS }, () => ask(prompt)));
  const names = label === "varied" ? answers.flatMap(toNames) : answers;
  report(label, names, (Date.now() - start) / 1000);
}

const start = Date.now();
report("variedWithMemory", await variedWithMemory(RUNS), (Date.now() - start) / 1000);
