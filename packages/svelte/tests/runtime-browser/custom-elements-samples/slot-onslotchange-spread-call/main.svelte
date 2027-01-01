<svelte:options customElement={{ tag: 'custom-element', props: { id: { type: 'Number' } } }} />

<script>
	import { once } from 'svelte/legacy';

	let { id = 1 } = $props();

	/** @param {number} id */
	function attrs(id) {
		$host().log(`attrs ${id}`);
		return { onslotchange: once(() => $host().log(`slotchange ${id}`)) };
	}
</script>

<slot {...attrs(id)} />
