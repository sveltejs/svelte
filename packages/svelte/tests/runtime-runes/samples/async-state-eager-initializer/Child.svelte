<script lang="ts">
	let { data }: { data: { id: string } } = $props();
	const id = $state.eager(data.id);
</script>

<p>{id}</p>
