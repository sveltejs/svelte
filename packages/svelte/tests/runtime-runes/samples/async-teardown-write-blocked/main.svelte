<script lang="ts">
	import Child from './Child.svelte';

	const deferred = Promise.withResolvers<string>();

	let navigated = $state(false);
	let mounted = $state(false);
	let portal = $state(1);
	let count = $state(0);

	function start() {
		count = 1;
		portal = 2;
	}
</script>

<button onclick={start}>start</button>
<button onclick={() => (navigated = true)}>navigate</button>
<button onclick={() => deferred.resolve('loaded')}>resolve</button>

<output>
	{#if navigated}
		<Child name="inline" onmount={() => (mounted = true)} />
	{:else}
		<i {@attach () => () => (portal = 0)}></i>
	{/if}

	{#if portal}
		{#if navigated}
			<Child name="portal" />
		{/if}
	{/if}

	<p>{navigated} {mounted} {count}</p>
	<p>{await (count ? deferred.promise : 'idle')}</p>
</output>
