import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const ParsedFood = z.object({
  items: z.array(
    z.object({
      name: z.string().describe("Short food name, e.g. 'Scrambled eggs'"),
      quantity: z.string().describe("Amount as eaten, e.g. '3 large', '6 oz cooked', '1 cup'"),
      kcal: z.number(),
      protein: z.number().describe("grams"),
      carbs: z.number().describe("grams"),
      fat: z.number().describe("grams"),
      assumption: z
        .string()
        .describe("The portion or preparation you assumed where the description was vague; empty if none"),
    }),
  ),
});

export type ParsedItem = z.infer<typeof ParsedFood>["items"][number];

export class FoodParseError extends Error {}

const SYSTEM = `You turn a plain-English description of food someone ate into a list of items with calories and macros.

Rules:
- One item per distinct food. Combine trivial additions into the food they go with only when they are usually eaten that way (e.g. "coffee with a splash of milk" is one item).
- Use USDA-style values for typical US portions. When the amount is vague ("a bowl", "some"), pick a realistic adult portion and say what you assumed in "assumption".
- Respect explicit amounts and brands exactly. Cooked vs raw weights matter for meat and grains; assume cooked unless told otherwise, and say so.
- Calories must agree with the macros (4 kcal/g protein and carbs, 9 kcal/g fat) within about 10%.
- Round kcal to the nearest 5 and macros to the nearest gram.
- If the text contains no food, return an empty list.`;

let client: Anthropic | null = null;

export async function parseFoodText(text: string): Promise<ParsedItem[]> {
  const input = text.trim().slice(0, 2000);
  if (!input) return [];

  if (process.env.NODE_ENV === "development" && process.env.FOOD_PARSER_STUB === "1") return stub(input);

  client ??= new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(ParsedFood) },
      system: SYSTEM,
      messages: [{ role: "user", content: input }],
    });
    if (response.stop_reason === "refusal") throw new FoodParseError("Claude declined to parse that. Enter it by hand.");
    if (response.stop_reason === "max_tokens") throw new FoodParseError("That was too long to parse in one go. Split it up.");
    const parsed = response.parsed_output;
    if (!parsed) throw new FoodParseError("Couldn't read the response. Try again.");
    return parsed.items;
  } catch (e) {
    if (e instanceof FoodParseError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new FoodParseError("Food parsing isn't set up: ANTHROPIC_API_KEY is missing or invalid.");
    if (e instanceof Anthropic.RateLimitError) throw new FoodParseError("Rate limited. Try again in a minute.");
    if (e instanceof Anthropic.APIConnectionError) throw new FoodParseError("Couldn't reach Claude. Check the connection.");
    if (e instanceof Anthropic.APIError) throw new FoodParseError(`Claude API error ${e.status}. Try again.`);
    throw e;
  }
}

// Dev-only canned parser so the UI can be exercised without an API key.
function stub(text: string): ParsedItem[] {
  return text
    .split(/,| and /)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => ({ name: s, quantity: "1 serving", kcal: 200, protein: 15, carbs: 20, fat: 7, assumption: "stub value" }));
}
