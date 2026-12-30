<script>
	import Menu from './Menu.svelte';

	export let icons;
	export let icon;
</script>

<ul>{#each icons as { component }}<svelte:component this={component} />{/each}</ul>

{#if icon}<svelte:component this={icons[icon]} />{:else}none{/if}

{#if icon}icon:<svelte:component this={icons[icon]} />{/if}

{#await icon then name}<b><svelte:component this={icons[name]} /></b>{/await}

<Menu let:name><svelte:component this={icons[name]} /></Menu>

<Menu
	>{#each Object.keys(icons) as name}<button
			on:click={() => (icon = name)}
			><svelte:component this={icons[name]} />{name}</button
		>{/each}</Menu
>
