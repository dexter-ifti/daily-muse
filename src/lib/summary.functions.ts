import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const InputSchema = z.object({
  date: z.string(),
  mood: z.number().nullable().optional(),
  notes: z.string().optional().default(""),
  tags: z.array(z.string()).optional().default([]),
  tasks: z
    .array(z.object({ title: z.string(), done: z.boolean() }))
    .optional()
    .default([]),
});

export const generateDailySummary = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const moodLabels: Record<number, string> = {
      1: "Rough",
      2: "Meh",
      3: "Okay",
      4: "Good",
      5: "Great",
    };

    const taskLines =
      data.tasks.length > 0
        ? data.tasks
            .map((t) => `- [${t.done ? "x" : " "}] ${t.title}`)
            .join("\n")
        : "(no tasks)";
    const tagLine = data.tags.length > 0 ? data.tags.map((t) => `#${t}`).join(" ") : "(none)";
    const moodLine = data.mood ? `${moodLabels[data.mood] ?? data.mood}` : "(not set)";

    const prompt = `You are summarizing my personal daily log into a short reflective recap.

Date: ${data.date}
Mood: ${moodLine}
Tags: ${tagLine}

Tasks:
${taskLines}

Notes:
${data.notes || "(empty)"}

Write a warm, concise summary (about 4-6 sentences) of how the day went. Mention what got done, what didn't, the overall mood, and any themes from the notes/tags. Write in second person ("you"). Plain prose, no headings or bullet points.`;

    const gateway = createLovableAiGatewayProvider(key);
    const { text } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      prompt,
    });

    return { summary: text.trim() };
  });
