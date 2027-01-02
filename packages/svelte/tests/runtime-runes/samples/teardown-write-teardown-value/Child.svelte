<script lang="ts">
	let { count }: { count: number } = $props();

	$effect.pre(() => {
		console.log(`setup ${count}`);
		return () => console.log(`teardown ${count}`);
	});
</script>
