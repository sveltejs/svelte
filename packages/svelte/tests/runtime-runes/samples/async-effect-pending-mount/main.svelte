<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Child from './Child.svelte';

	let show = $state(false);
	const d = Promise.withResolvers<string>();

	function load() {
		const child = mount(Child, { target: document.createElement('div') });
		return d.promise.finally(() => unmount(child));
	}
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => d.resolve('done')}>resolve</button>
<output>{$effect.pending()}</output>

{#if show}
	{@const value = await load()}
	<p>{value}</p>
{/if}
