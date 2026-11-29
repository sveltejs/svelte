<script lang="ts">
	let child_tag = $state('rect');
</script>

{#snippet standalone_circle()}
	<svelte:element this={'circle'} class="standalone" cx="10" cy="10" r="5"></svelte:element>
{/snippet}

<button onclick={() => (child_tag = 'ellipse')}>change</button>

<svelte:element this={'svg'} width={20} height={20} viewBox="0 0 40 40">
	<svelte:element this={'circle'} class="nested-literal" cx="20" cy="20" r="18"></svelte:element>
	<svelte:element this={child_tag} class="nested-dynamic" width="10" height="10"></svelte:element>
	<a href="#svg-link"><text>link</text></a>
	<svelte:element this={'foreignObject'}>
		<svelte:element this={'span'} class="fo-dynamic">ok</svelte:element>
		<span class="fo-regular">ok</span>
		<a class="fo-link" href="#html-link">html</a>
	</svelte:element>
	{@render standalone_circle()}
</svelte:element>
