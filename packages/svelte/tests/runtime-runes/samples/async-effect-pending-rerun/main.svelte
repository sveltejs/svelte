<script lang="ts">
	let page = $state(-1);
	const requests = [Promise.withResolvers<string>(), Promise.withResolvers<string>()];
	const settings = Promise.withResolvers<string>();
</script>

<button onclick={() => page = 0}>show</button>
<button onclick={() => page = 1}>next</button>
<button onclick={() => requests[0].resolve('A')}>A</button>
<button onclick={() => requests[1].resolve('B')}>B</button>
<button onclick={() => settings.resolve('C')}>C</button>

{#if page >= 0}
	{@const data = await requests[page].promise}
	{const config = await settings.promise}
	<p>{data} {config}</p>
{/if}
<output>{$effect.pending()}</output>
