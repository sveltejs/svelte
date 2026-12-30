<script>
	import { getAbortSignal } from 'svelte';

	let trigger = $state(0);
	let value = $state(0);

	function load(v) {
		getAbortSignal().addEventListener('abort', () => console.log('aborted', v));
		return `data-${v}`;
	}

	$effect(() => {
		if (trigger > 0) value = 1;
	});

	$effect(() => {
		if (trigger > 0) value = 2;
	});
</script>

<button onclick={() => trigger++}>trigger</button>

{#await load(value) then data}
	<span>{data}</span>
{/await}
