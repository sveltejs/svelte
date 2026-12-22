<script lang="ts">
	let { read }: { read: () => string } = $props();

	$effect(() => () => console.log('toast ' + read()));
</script>
