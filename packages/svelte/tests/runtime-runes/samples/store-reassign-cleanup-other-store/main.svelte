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

	function done() {
		store = a;
		editing = false;
	}

	function update_and_switch() {
		$store = 'new A';
		store = b;
		editing = false;
	}
</script>

<button onclick={edit}>edit B</button>
<button onclick={done}>done</button>
<button onclick={() => a.set('updated A')}>update A</button>
<button onclick={() => (editing = true)}>edit A</button>
<button onclick={update_and_switch}>update A and switch to B</button>

{#if !editing}<p>{$store}</p>{/if}
