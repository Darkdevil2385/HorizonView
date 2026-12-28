import { parse } from 'svelte/compiler';

/** `{#each liste as x (x.id)}` wird zu `{#each once(liste, (x) => x.id) as x (x.id)}`: Ein doppelter Eintrag bricht die Karte nicht mehr ab. */
export function onceKeys(code: string): string {
	if (!/\{#each[^]*?\)\}/.test(code)) return code;
	const tree = parse(code, { modern: true });
	const puts: [at: number, text: string][] = [];
	const walk = (node: any): void => {
		if (!node || typeof node !== 'object') return;
		if (Array.isArray(node)) return node.forEach(walk);
		// Nach der Nummer benannt gibt es nichts Doppeltes
		if (node.type === 'EachBlock' && node.key && node.context && !(node.key.type === 'Identifier' && node.key.name === node.index)) {
			const part = (x: { start: number; end: number }) => code.slice(x.start, x.end);
			puts.push([node.expression.start, '__once('], [node.expression.end, `, (${part(node.context)}${node.index ? `, ${node.index}` : ''}) => (${part(node.key)}))`]);
		}
		for (const [name, x] of Object.entries(node)) if (name !== 'expression' && name !== 'key' && name !== 'context') walk(x);
	};
	walk(tree.fragment);
	if (!puts.length) return code;
	const add = "import { once as __once } from '$lib/ui/once';";
	const script = tree.instance as unknown as { content: { start: number } } | null;
	if (script) puts.push([script.content.start, add]);
	let out = code;
	for (const [at, text] of puts.sort((a, b) => b[0] - a[0])) out = out.slice(0, at) + text + out.slice(at);
	return script ? out : `<script lang="ts">${add}</script>${out}`;
}
