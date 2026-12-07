<script lang="ts">
	import { createRawSnippet } from 'svelte';

	let result = '';

	const probe = createRawSnippet(() => ({
		render: () => '<span></span>',
		setup(node) {
			const img = node.parentElement?.querySelector('img');
			result = `${img?.isConnected}:${img?.ownerDocument === document}`;
		}
	}));
</script>

{#if true}
	<div>
		{#if true}
			<picture>
				<source srcset="small.webp 400w, large.webp 800w" sizes="100vw" type="image/webp" />
				<img src="small.jpg" srcset="small.jpg 400w, large.jpg 800w" sizes="100vw" alt="" />
				{@render probe()}
			</picture>
		{/if}
	</div>
{/if}

<output>{result}</output>
