<script lang="ts">
	import { mount, onMount, unmount } from 'svelte';
	import Child from './Child.svelte';

	let container = $state<HTMLDivElement>();
	let data = $state<Record<string, unknown>>({ label: 'hello' });

	onMount(() => {
		if (!container) return;
		const props = new Proxy({}, { get: (_, key) => data[String(key)] });
		const instance = mount(Child, { target: container, props });
		return () => {
			unmount(instance);
		};
	});
</script>

<button class="update" onclick={() => (data = { label: 'updated' })}>update</button>
<div bind:this={container}></div>
