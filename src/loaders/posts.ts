// Loader de posts: lee src/content/blog/*.html y *.md.
//
// Cada archivo empieza con un encabezado YAML entre líneas `---` (título, fecha,
// etiquetas...). En los .html el resto es HTML tal cual; en los .md, Markdown.
//
// Al compilar:
//   - <pre><code class="language-xxx"> se colorea con Shiki.
//   - \( ... \) y \[ ... \] se convierten en fórmulas con KaTeX.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import katex from 'katex';
import { createHighlighter, type Highlighter } from 'shiki';
import YAML from 'yaml';

// Lenguajes que Shiki colorea; los alias apuntan a uno de ellos.
const LANGS = ['julia', 'r', 'clojure', 'haskell', 'rust', 'python', 'lua', 'latex', 'tex', 'typst', 'bash', 'toml', 'json', 'yaml', 'html', 'css', 'javascript', 'dockerfile'];
const ALIAS: Record<string, string> = { lilypond: 'tex', ly: 'tex', metapost: 'tex', metafun: 'tex', context: 'tex', mp: 'tex', jl: 'julia', py: 'python', sh: 'bash', js: 'javascript' };
const THEMES = { light: 'github-light', dark: 'github-dark' };

let highlighter: Promise<Highlighter> | undefined;
const getHighlighter = () => (highlighter ??= createHighlighter({ themes: Object.values(THEMES), langs: LANGS }));

function decode(s: string) {
	return s
		.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
		.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&');
}

async function highlight(html: string) {
	const hl = await getHighlighter();
	return html.replace(/<pre><code class="language-([\w-]+)">([\s\S]*?)<\/code><\/pre>/g, (_, lang: string, code: string) => {
		const l = ALIAS[lang] ?? lang;
		return hl
			.codeToHtml(decode(code), { lang: LANGS.includes(l) ? l : 'text', themes: THEMES })
			.replace('<pre class="shiki', `<pre data-lang="${lang}" class="shiki`);
	});
}

function math(html: string) {
	// No tocar el interior de <pre>, <code>, <script> ni <style>.
	const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)/);
	return parts
		.map((p, i) =>
			i % 2
				? p
				: p
						.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => katex.renderToString(decode(tex), { displayMode: true, throwOnError: false }))
						.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => katex.renderToString(decode(tex), { throwOnError: false })),
		)
		.join('');
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function postsLoader({ base }: { base: string }): Loader {
	return {
		name: 'posts-html-md',
		load: async ({ config, store, parseData, generateDigest, renderMarkdown, logger, watcher }) => {
			const dir = fileURLToPath(new URL(base.replace(/\/?$/, '/'), config.root));

			async function loadFile(file: string) {
				const ext = path.extname(file);
				const id = path.basename(file, ext);
				const raw = (await fs.readFile(path.join(dir, file), 'utf8')).replace(/^﻿/, '');
				const m = raw.match(FRONTMATTER);
				if (!m) return logger.warn(`${file}: falta el encabezado --- ... ---, se ignora`);
				const body = raw.slice(m[0].length);
				const data = await parseData({ id, data: YAML.parse(m[1]) ?? {}, filePath: path.join(base, file) });
				let html = ext === '.md' ? (await renderMarkdown(body)).html : await highlight(body);
				html = math(html);
				store.set({ id, data, body, rendered: { html }, digest: generateDigest(raw), filePath: path.join(base, file) });
			}

			async function loadAll() {
				store.clear();
				const files = (await fs.readdir(dir)).filter((f) => /\.(html|md)$/.test(f) && !f.startsWith('_'));
				await Promise.all(files.map(loadFile));
				logger.info(`${files.length} posts`);
			}

			await loadAll();
			if (watcher) {
				watcher.add(dir);
				const onChange = (f: string) => path.resolve(path.dirname(f)) === path.resolve(dir) && loadAll();
				watcher.on('change', onChange);
				watcher.on('add', onChange);
				watcher.on('unlink', onChange);
			}
		},
	};
}
