<script lang="ts">
	import Child from './Child.svelte';

	const enter = () => ({ duration: 0 });
	const leave = () => ({ duration: 100 });

	let count = $state(0);
	let other = $state(0);
	let show = $state(true);
	let gone = $state(false);
	let intros = $state(0);

	$effect(() => {
		if (count > 0) other = 1;
	});
	$effect(() => {
		if (count > 0) show = true;
	});
	$effect(() => {
		if (count > 0) gone = true;
	});
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => count++}>increment</button>

{#if show}
	<p in:enter out:leave onintrostart={() => intros++}>shown</p>
{/if}

{#if !gone}
	<Child read={() => `intros=${intros} other=${other}`} />
{/if}
