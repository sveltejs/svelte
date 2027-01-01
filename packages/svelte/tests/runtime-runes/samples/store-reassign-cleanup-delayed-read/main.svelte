<script lang="ts">
	import { writable } from 'svelte/store';

	const a = writable('A');
	const b = writable('B');

	let store = $state.raw(a);
	let editing = $state(false);

	$effect(() => {
		if (editing) return () => console.log('save', $store);
	});

	function edit() {
		store = b;
		editing = true;
	}
</script>

<button onclick={edit}>edit B</button>
<button onclick={() => (editing = false)}>done</button>

{#if !editing}<p>{$store}</p>{/if}
