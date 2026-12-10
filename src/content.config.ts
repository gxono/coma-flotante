import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { postsLoader } from './loaders/posts';

const blog = defineCollection({
	// Posts en src/content/blog/: archivos .html (o .md) con encabezado YAML.
	loader: postsLoader({ base: './src/content/blog' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		// Archivo descargable (p. ej. el cuaderno Pluto), dentro de public/blog/<post>/
		notebook: z.string().optional(),
		// true = no se publica
		draft: z.boolean().default(false),
	}),
});

export const collections = { blog };
