<script>
	import Menu from './Menu.svelte';

	let { icons, icon = $bindable() } = $props();
</script>

<ul>{#each icons as { component }}{@const SvelteComponent = component}<SvelteComponent />{/each}</ul>

{#if icon}{@const SvelteComponent_1 = icons[icon]}<SvelteComponent_1 />{:else}none{/if}

{#if icon}icon:{@const SvelteComponent_2 = icons[icon]}<SvelteComponent_2 />{/if}

{#await icon then name}{@const SvelteComponent_3 = icons[name]}<b><SvelteComponent_3 /></b>{/await}

<Menu>{#snippet children({ name })}
		{@const SvelteComponent_4 = icons[name]}<SvelteComponent_4 />	{/snippet}
</Menu>

<Menu
	>{#each Object.keys(icons) as name}{@const SvelteComponent_5 = icons[name]}<button
			onclick={() => (icon = name)}
			><SvelteComponent_5 />{name}</button
		>{/each}</Menu
>