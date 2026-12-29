<script lang="ts">
	let { count, bump }: { count: number; bump: () => void } = $props();

	bump();

	$effect(() => {
		count;
	});
</script>
