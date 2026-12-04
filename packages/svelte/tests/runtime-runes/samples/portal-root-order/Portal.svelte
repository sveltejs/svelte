<script lang="ts">
	let { count }: { count: number } = $props();
	let p: HTMLParagraphElement;
</script>

<!-- This initial effect must not put the portal root ahead of its owner's update. -->
<p bind:this={p}>{count} items</p>
