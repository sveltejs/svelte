<script lang="ts">
	import Child from './Child.svelte';

	let shown = $state(false);
	let count = $state(0);
	let other = $state(0);

	let second = Promise.withResolvers<void>();

	$effect(() => {
		console.log(`count:${count}`);
	});

	$effect(() => {
		console.log(`other:${other}`);
	});
</script>

<button onclick={() => (shown = true)}>show</button>
<button onclick={() => other++}>other</button>
<button onclick={() => second.resolve()}>resolve</button>

<output>{count}:{other}</output>

{#if shown}
	<Child on_step={() => count++} wait={second.promise} />
{/if}
