<script>
	import { untrack } from 'svelte';
	import { SvelteURL, SvelteURLSearchParams } from 'svelte/reactivity';

	const params = new SvelteURLSearchParams('b=2&a=1');
	const url = new SvelteURL('https://example.com/?a=hello%20world&b=1');
	let runs = $state(0);
	let url_runs = $state(0);

	$effect(() => {
		params.toString();
		untrack(() => {
			runs += 1;
		});
	});

	$effect(() => {
		url.searchParams.toString();
		untrack(() => {
			url_runs += 1;
		});
	});
</script>

<div>{params.toString()} | runs: {runs}</div>
<div>{url.href} | url_runs: {url_runs}</div>
<button onclick={() => params.sort()}>sort</button>
<button onclick={() => url.searchParams.sort()}>sort url</button>
