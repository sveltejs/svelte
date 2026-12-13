<script lang="ts">
	import Child from './Child.svelte';

	const items = $state(['a']);
</script>

<button onclick={() => items.push(String.fromCharCode(97 + items.length))}>add</button>
<button onclick={() => items.reverse()}>reverse</button>
<button onclick={() => items.shift()}>remove</button>

<output>
	{#each items as id (id)}
		<Child label={await Promise.resolve(id)} />
	{/each}
</output>

<output>
	{#each items as id}
		<Child label={await Promise.resolve(id)} />
	{/each}
</output>
