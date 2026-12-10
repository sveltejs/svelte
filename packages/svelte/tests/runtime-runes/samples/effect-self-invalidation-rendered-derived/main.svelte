<script lang="ts">
	let count = $state(0);
	const doubled = $derived(count * 2);

	$effect(() => {
		console.log(count);
		if (count < 2) count += 1;
	});
</script>

<p>{count} * 2 = {doubled}</p>
