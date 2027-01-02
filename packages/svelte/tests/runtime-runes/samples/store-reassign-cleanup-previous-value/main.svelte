<script lang="ts">
	import { untrack } from 'svelte';
	import { writable, type Writable } from 'svelte/store';

	const a = writable('A');
	const b = writable('B');

	let store = $state.raw<Writable<string> | null>(a);
	let action = $state.raw({ type: '' });

	$effect(() => {
		if (action.type === 'restore') {
			store = null;
			store = a;
		} else if (action.type === 'restore and read') {
			store = null;
			store = a;
			untrack(() => $store);
		} else if (action.type === 'restore in cleanup') {
			return () => {
				store = null;
				store = a;
				console.log('restored', $store);
			};
		} else if (action.type === 'switch in cleanup') {
			return () => {
				store = b;
				console.log('switched', $store);
			};
		}
	});

	$effect(() => {
		$store;
		return () => console.log('cleanup', $store);
	});

	function run(value: string, next: Writable<string> | null, type: string) {
		a.set(value);
		store = next;
		action = { type };
	}
</script>

<button onclick={() => (action = { type: 'restore' })}>restore in effect</button>
<button onclick={() => run('A1', b, 'restore')}>switch to B, restore in effect</button>
<button onclick={() => run('A2', null, 'restore and read')}>disconnect, restore in effect</button>
<button onclick={() => (action = { type: 'restore in cleanup' })}>restore in cleanup</button>
<button onclick={() => run('A3', a, '')}>update A</button>
<button onclick={() => (store = b)}>switch to B</button>
<button onclick={() => run('A4', a, 'switch in cleanup')}>switch to A, switch in cleanup</button>

<p>{$store}</p>
