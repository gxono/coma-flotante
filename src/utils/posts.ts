import { getCollection } from 'astro:content';

// Posts publicados (sin borradores), del más nuevo al más viejo.
export async function getPosts() {
	const posts = await getCollection('blog', ({ data }) => !data.draft);
	return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

// "Estadística" -> "estadistica"
export const tagSlug = (tag: string) =>
	tag.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Etiquetas con su cantidad de posts, ordenadas por cantidad.
export async function getTags() {
	const count = new Map<string, number>();
	for (const p of await getPosts()) for (const t of p.data.tags) count.set(t, (count.get(t) ?? 0) + 1);
	return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([tag, n]) => ({ tag, n, slug: tagSlug(tag) }));
}
