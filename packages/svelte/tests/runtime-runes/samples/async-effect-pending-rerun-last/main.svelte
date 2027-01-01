<script lang="ts">
	let page = $state(-1);
	const requests = [Promise.withResolvers<string>(), Promise.withResolvers<string>()];
	$effect(() => console.log($effect.pending()));
	const locale = await Promise.resolve('en');
</script>

<button onclick={() => page = 0}>show</button>
<button onclick={() => page = 1}>next</button>
<button onclick={() => requests[0].resolve('A')}>A</button>
<button onclick={() => requests[1].resolve('B')}>B</button>

{#if page >= 0}
	{@const data = await requests[page].promise}
	{const first = data.toLocaleLowerCase(locale)}
	<p>{first} {data}</p>
{/if}
