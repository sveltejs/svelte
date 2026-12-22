<script lang="ts">
	let { write }: { write: () => void } = $props();

	$effect(() => () => {
		write();
		console.log('box wrote');
	});
</script>
