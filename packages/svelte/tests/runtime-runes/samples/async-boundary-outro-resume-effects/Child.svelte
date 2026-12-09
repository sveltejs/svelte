<script lang="ts">
	let { promise }: { promise: Promise<string> } = $props();
	let node: HTMLParagraphElement;

	$effect(() => {
		console.log(node.textContent);
	});
</script>

<p bind:this={node}>{await promise}</p>
