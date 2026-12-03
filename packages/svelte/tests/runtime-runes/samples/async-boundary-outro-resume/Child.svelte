<script lang="ts">
	let { promise }: { promise: Promise<string> } = $props();

	await promise;
</script>

<p>ready</p>
