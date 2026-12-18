<script lang="ts">
	let items = $state([1]);
	let shared = $state(0);
	let independent = $state(0);
	const gate = Promise.withResolvers<void>();

	function remove() {
		items = [];
		shared++;
	}

	async function load() {
		const value = `${shared}:${independent}`;
		console.log(value);
		return value;
	}
</script>

<button onclick={remove}>remove</button>
<button onclick={() => shared++}>shared</button>
<button onclick={() => independent++}>independent</button>
<button onclick={() => gate.resolve()}>resolve</button>

<output>
	{#each items as item (item)}
		{await load()}
	{:else}
		{await gate.promise}empty ({shared})
	{/each}
</output>
