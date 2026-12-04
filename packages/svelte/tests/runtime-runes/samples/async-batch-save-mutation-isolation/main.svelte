<script lang="ts">
	import { untrack } from 'svelte';

	let show = $state(false);
	let count = $state(0);
	let other = $state(0);

	const p1 = Promise.withResolvers<void>();
	const p2 = Promise.withResolvers<void>();

	$effect(() => {
		console.log(`count:${count}`);
	});

	$effect(() => {
		console.log(`other:${other}`);
	});
</script>

<button onclick={() => show = !show}>toggle</button>
<button onclick={() => p1.resolve()}>p1</button>
<button onclick={() => other++}>other</button>
<button onclick={() => p2.resolve()}>p2</button>

<output>
	{#if show}
		<p>
			{(await p1.promise, untrack(() => count++), await p2.promise, 'ready')}
		</p>
	{/if}
</output>
