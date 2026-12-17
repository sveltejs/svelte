<script lang="ts">
	let name = $state('A');
	let a = $state(true);
	let b = $state(false);
	let c = $state(false);
</script>

<svelte:head>
	{#if a}<title>{name}</title>{/if}
	{#if b}<title>B</title>{/if}
	{#if c}<title>C</title>{/if}
</svelte:head>

<button onclick={() => (name = 'A2')}>rename A</button>
<button onclick={() => (a = false)}>remove A</button>
<button onclick={() => (b = !b)}>toggle B</button>
<button onclick={() => (c = !c)}>toggle C</button>
