<script lang="ts">
	const defaults = ['later'];
	let first = $state(defaults);
	let second = $state(defaults);
	let loaded = $state(false);
</script>

<input type="checkbox" value="later" bind:group={first} />

<input type="checkbox" value="now" bind:group={second} />
{#if loaded}
	<input type="checkbox" value="later" bind:group={second} />
{/if}
<button onclick={() => loaded = true}>Load more</button>
<output>{first.join(',')}|{second.join(',')}</output>
