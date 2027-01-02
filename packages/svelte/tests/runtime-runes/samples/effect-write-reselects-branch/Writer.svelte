<script lang="ts">
	let { write }: { write: () => void } = $props();

	$effect(() => {
		write();
	});
</script>
