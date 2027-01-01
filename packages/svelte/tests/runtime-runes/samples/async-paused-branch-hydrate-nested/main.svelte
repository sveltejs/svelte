<script lang="ts">
	import { fade } from 'svelte/transition';

	let { browser = false }: { browser?: boolean } = $props();
	let outer = $state(true);

	const p1 = browser ? Promise.withResolvers<boolean>() : { promise: Promise.resolve(true), resolve: () => {} };
	const p2 = browser ? Promise.withResolvers<string>() : { promise: Promise.resolve('server'), resolve: () => {} };
</script>

<button onclick={() => (outer = false)}>close</button>
<button onclick={() => p1.resolve(true)}>resolve1</button>
<button onclick={() => (outer = true)}>reopen</button>
<button onclick={() => p2.resolve('client')}>resolve2</button>

{#if outer}
	<div class="out" out:fade={{ duration: 5000 }}>
		{#if await p1.promise}
			{@const val = await p2.promise}
			<p>{val}</p>
		{/if}
	</div>
{/if}
