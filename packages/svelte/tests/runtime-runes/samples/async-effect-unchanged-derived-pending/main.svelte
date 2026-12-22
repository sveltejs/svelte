<script lang="ts">
	import { untrack } from 'svelte';

	let count = $state(0);
	let kick = $state(0);
	let wait = $state(false);

	const positive = $derived(count >= 0); // always true

	$effect(() => {
		positive;
		kick;
		console.log('effect');
		untrack(() => count++);
	});
</script>

<button onclick={() => (wait = true)}>wait</button>
<button onclick={() => kick++}>kick</button>

<svelte:boundary>
	{await (wait ? new Promise(() => {}) : 'done')}
</svelte:boundary>
