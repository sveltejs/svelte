<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('greeting', 'world');
	let fn = await Promise.resolve(() => Promise.resolve('hello'));
</script>

<output>
	<p>{await fn()}</p>
	{#if true}
		{const a = $derived(await 1), b = getContext<string>('greeting')}
		<p>{a} {b}</p>
	{/if}
</output>
