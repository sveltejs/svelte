<script>
	import { flushSync, untrack } from 'svelte';

	let trigger = $state(0);
	let other = $state(0);
	const queue = [];

	function load(a, b) {
		console.log(`pending ${a}:${b}`);
		return new Promise((resolve) => queue.push(() => resolve(`${a}:${b}`)));
	}

	$effect(() => {
		if (trigger > 0) {
			untrack(() => flushSync(() => other++));
			console.log('effect end');
		}
	});
</script>

<button onclick={() => trigger++}>go</button>
<button onclick={() => queue.splice(0).forEach((resolve) => resolve())}>resolve</button>
<p>{other}</p>

<svelte:boundary>
	<span>{await load(trigger, other)}</span>
	{#snippet pending()}
		loading
	{/snippet}
</svelte:boundary>
