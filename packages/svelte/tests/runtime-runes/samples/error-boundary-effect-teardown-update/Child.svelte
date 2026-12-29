<script lang="ts">
	let count = $state(0);

	$effect(() => {
		console.log(count);
		return () => {
			console.log('cleanup');
			throw new Error('boom');
		};
	});
</script>

<button onclick={() => count++}>update</button>
