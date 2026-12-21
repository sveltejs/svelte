<script lang="ts">
	let count = $state(0);

	const destroy = $effect.root(() => {
		$effect(() => {
			console.log('run', count);

			return () => {
				console.log('cleanup');
				destroy();
			};
		});
	});
</script>

<button onclick={() => count++}>update</button>
