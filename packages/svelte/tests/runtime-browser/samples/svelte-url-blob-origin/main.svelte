<script lang="ts">
	import { SvelteURL } from 'svelte/reactivity';

	const url = new SvelteURL('blob:https://one.example/id');
	const origin = $derived(url.origin);
</script>

<button onclick={() => (url.href = 'blob:https://two.example/id')}>Change URL</button>
<output>{origin}</output>
