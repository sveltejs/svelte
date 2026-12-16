<script lang="ts">
	let { on_effect }: { on_effect: () => void } = $props();

	await 0;

	$effect(() => {
		on_effect();
	});
</script>
