<script lang="ts">
	import Child from './Child.svelte';

	let container: HTMLDivElement;
	let instance: any;
	let events = $state<number[]>([]);
	let read_count = $state<number | null>(null);

	function mount_child() {
		instance = new (Child as any)({
			target: container,
			props: { count: 1, label: 'init' }
		});
		instance.$on('ping', (e: CustomEvent<number>) => {
			events.push(e.detail);
		});
		read_count = instance.get_count();
	}

	function update_child() {
		const next = instance.get_count() + 1;
		instance.$set({ count: next, label: `v${next}` });
		read_count = instance.get_count();
	}

	function destroy_child() {
		instance.$destroy();
	}
</script>

<button class="mount" onclick={mount_child}>mount</button>
<button class="update" onclick={update_child}>update</button>
<button class="destroy" onclick={destroy_child}>destroy</button>

<output>
	<div bind:this={container}></div>
	<p>events:{events.join(',')}|read:{read_count}</p>
</output>
