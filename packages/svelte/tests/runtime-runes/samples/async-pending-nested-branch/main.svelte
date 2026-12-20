<script lang="ts">
	let outer = $state(false);
	let inner = $state(false);
	const { promise, resolve } = Promise.withResolvers<string>();

	function load() {
		console.log('load');
		return promise;
	}
</script>

<button onclick={() => (inner = true)}>pending</button>
<button onclick={() => (outer = true)}>reveal outer</button>
<button onclick={() => resolve('ready')}>resolve</button>

<output>
	{#if outer || inner}
		<section>{#if inner}<p>{await load()}</p>{/if}</section>
	{/if}
</output>
