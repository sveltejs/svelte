<script lang="ts">
	const SVG_NS = 'http://www.w3.org/2000/svg';
	let show = $state(false);
	let tag = $state('svg');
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
		<title>Warning</title>
		<rect x="10" y="10" width="20" height="20" />
	{/if}
</svelte:element>

<svelte:element this={'svg'} id="dynamic-svg-anchor" viewBox="0 0 100 100">
	<a href="#foo">
		{#if show}
			<title>Link</title>
			<circle cx="50" cy="50" r="30" />
		{/if}
	</a>
	<rect x="10" y="10" width="20" height="20" />
</svelte:element>

<svelte:element this={'svg'} id="dynamic-svg-anchor-only" viewBox="0 0 100 100">
	<a href="#bar">
		{#if show}
			<circle cx="25" cy="25" r="15" />
		{/if}
	</a>
</svelte:element>

<svelte:element this={tag} xmlns={SVG_NS} id="dynamic-xmlns-svg" viewBox="0 0 100 100">
	<circle cx="50" cy="50" r="40" />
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
