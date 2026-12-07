<script lang="ts">
	let { on_step, wait }: { on_step: () => void; wait: Promise<void> } = $props();

	await 0;
	on_step();
	$effect(() => {
		console.log('child');
	});
	await wait;
</script>
