<script lang="ts">
	let { value = $bindable() }: { value: { count: number } } = $props();
	const doubled = $derived(value.count * 2);

	$effect(() => {
		console.log(value.count);
		if (value.count < 2) value = { ...value, count: value.count + 1 };
	});
</script>

<p>doubled: {doubled}</p>
