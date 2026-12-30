<script lang="ts">
	import { readable, type Readable } from 'svelte/store';

	const a: Readable<string> = readable('A', () => {
		return () => console.log('switched to', $store);
	});

	const b: Readable<string> = {
		subscribe(run) {
			console.log('subscribe');
			run('B');
			return () => console.log('unsubscribe');
		}
	};

	let store = $state.raw<Readable<string> | null>(a);
</script>

<button onclick={() => (store = b)}>switch</button>
<button onclick={() => (store = null)}>disconnect</button>
<output>{$store}</output>
