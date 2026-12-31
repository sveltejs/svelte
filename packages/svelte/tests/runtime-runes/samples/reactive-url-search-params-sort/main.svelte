<script>
	import { untrack } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';

	const params = new SvelteURLSearchParams('b=2&a=1');
	let runs = $state(0);

	$effect(() => {
		params.toString();
		untrack(() => {
			runs += 1;
		});
	});
</script>

<div>{params.toString()} | runs: {runs}</div>
<button onclick={() => params.sort()}>sort</button>
