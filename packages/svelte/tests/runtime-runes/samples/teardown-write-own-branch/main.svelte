<script lang="ts">
	let compact = $state(false);

	function measure() {
		compact = true;
		return () => (compact = false);
	}
</script>

<output>
	{#if compact}
		<p {@attach measure}>compact</p>
	{:else}
		<p {@attach measure}>wide</p>
	{/if}
</output>
