<script lang="ts">
	import Child from './Child.svelte';

	const deferred = Promise.withResolvers<string>();

	let navigated = $state(false);
	let mounted = $state(false);
	let portal = $state(1);
	let load = $state(false);

	function start() {
		load = true;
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

	<p>mounted: {mounted}</p>
	<p>{await (load ? deferred.promise : 'idle')}</p>
</output>
