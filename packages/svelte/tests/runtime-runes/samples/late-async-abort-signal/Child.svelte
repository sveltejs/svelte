<script lang="ts">
	let { promise }: { promise: Promise<number> } = $props();

	const first = $derived(await Promise.resolve('one'));
	const value = $derived(await promise);
</script>

<p>{first} {value}</p>
