import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value);
    return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a valid calendar date in YYYY-MM-DD format");

const writing = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/writing" }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
        category: z.string().trim().min(1),
        tags: z.array(z.string()).default([]),
        date: day.optional(),
        archived: z.boolean().default(false),
        updated: day.optional(),
        minutes: z.number().int().positive().optional(),
        image: image().optional(),
        alt: z.string().trim().min(1).optional(),
        featured: z.boolean().default(false),
        draft: z.boolean().default(true),
      })
      .refine(
        (p) => !p.image || !!p.alt,
        "Provide alt text for the featured image",
      )
      .refine(
        (p) => p.draft || p.date || p.archived,
        "Published articles need a publication date",
      )
      .refine(
        (p) => !p.updated || (!!p.date && p.updated >= p.date),
        "Update precedes publication",
      ),
});

export const collections = { writing };
