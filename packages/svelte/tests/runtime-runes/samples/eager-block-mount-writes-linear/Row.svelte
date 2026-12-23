<script lang="ts">
	let ref: HTMLElement | null = $state(null);

	// depends on the element that the attachment below writes, so the block re-runs eagerly
	const show = $derived.by(() => {
		ref;
		return true;
	});
</script>

{#if show}
	<p
		{@attach (node) => {
			ref = node;
		}}
	></p>
{/if}
