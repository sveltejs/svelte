<script lang="ts">
	import { writable } from 'svelte/store';

	function get() {
		return b;
	}

	const a = $derived($store);
	const store = $derived(get());
	const b = $derived(await writable(42));
</script>

<output>{$store} {a}</output>
