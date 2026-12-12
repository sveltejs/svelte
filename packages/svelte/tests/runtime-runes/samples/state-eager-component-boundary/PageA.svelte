<script lang="ts">
	let { data } = $props();
	const id = $derived(data.a.id);
</script>

<p>page A: {$state.eager(id)}</p>
