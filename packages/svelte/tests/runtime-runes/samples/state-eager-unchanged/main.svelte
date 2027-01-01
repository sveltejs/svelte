<script lang="ts">
	let count = $state(0);
	const parity = $derived(count % 2);

	$effect(() => {
		console.log($state.eager(parity));
	});

	$effect(() => {
		console.log(`${count}:${$state.eager(parity)}`);
	});
</script>

<button onclick={() => (count += 2)}>add two</button>
<button onclick={() => count++}>add one</button>
