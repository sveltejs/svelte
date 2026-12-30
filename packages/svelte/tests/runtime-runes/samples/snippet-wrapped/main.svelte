<script lang="ts">
	import { createRawSnippet, type Snippet } from 'svelte';

	const raw = createRawSnippet<[string]>((text) => ({
		render: () => `<p>${text()}</p>`
	}));

	const snippets = {
		bound: raw.bind(undefined),
		proxy: new Proxy(raw, {}),
		call: raw,
		apply: raw,
		bind: raw,
		missing: undefined as Snippet<[string]> | undefined,
		nullish: null as Snippet<[string]> | null
	};

	function proxy(snippet: Snippet<[string]>) {
		return new Proxy(snippet, {});
	}

	function unexpected(): string {
		throw new Error('Optional snippet arguments must not be evaluated');
	}
</script>

{#snippet compiled(text: string)}
	<p>{text}</p>
{/snippet}

<output>
	{@render snippets.bound('raw bound')}
	{@render snippets.proxy('raw proxy')}
	{@render compiled.bind(undefined)('compiled bound')}
	{@render proxy(compiled)('compiled proxy')}
	{@render snippets.call('property call')}
	{@render snippets?.apply?.('property apply')}
	{@render snippets.bind?.('property bind')}
	{@render snippets.missing?.(unexpected())}
	{@render snippets.nullish?.(unexpected())}
</output>
