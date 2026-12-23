<script>
	import { SvelteMap, SvelteURL } from 'svelte/reactivity';

	let path = $state('/a');

	function without_query() {
		const url = new SvelteURL(path, 'https://svelte.dev');

		// none of these change the URL
		url.protocol = 'https:';
		url.host = 'svelte.dev';
		url.search = '';
		url.href = `https://svelte.dev${path}`;

		return url.href;
	}

	function last_segment() {
		const map = new SvelteMap();
		map.set('segment', path.slice(1));

		return map.get('segment');
	}

	$inspect(without_query(), last_segment());
</script>

<button onclick={() => (path = '/b')}>next</button>
