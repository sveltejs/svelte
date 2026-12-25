<script lang="ts">
	let show = $state(false);
	let props = $state({
		width: '100',
		height: '100',
		viewBox: '0 0 100 100'
	});
</script>

<button onclick={() => (show = !show)}>toggle</button>

<svelte:element this={'svg'} id="dynamic-svg" {...props}>
	<title>Icon</title>
	<defs>
		<linearGradient id="grad" />
	</defs>
	<circle cx="50" cy="50" r="40" />
	{#if show}
		<rect x="10" y="10" width="20" height="20" />
	{/if}
</svelte:element>

<svelte:element this={'math'} id="dynamic-math">
	<mrow><mi>x</mi></mrow>
</svelte:element>

<svelte:element this={'div'} id="html-with-svgs">
	<svg><circle cx="5" cy="5" r="5" /></svg> <svg><rect width="10" height="10" /></svg>
</svelte:element>

<svelte:element this={'div'} id="html-with-dynamic-svgs">
	<svelte:element this={'svg'} xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="5" /></svelte:element> <svelte:element this={'svg'} xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" /></svelte:element>
</svelte:element>
