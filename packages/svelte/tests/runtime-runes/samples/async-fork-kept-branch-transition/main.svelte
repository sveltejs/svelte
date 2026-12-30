<script lang="ts">
	import { fork } from 'svelte';

	let a = $state(false);
	let b = $state(true);
	let c = $state(false);
	let f1: ReturnType<typeof fork>;
	let f2: ReturnType<typeof fork>;

	function custom(_node: Element) {
		return {
			duration: 0,
			tick(t: number) {
				if (t === 1 || t === 0) console.log(`tick:${t}`);
			}
		};
	}
</script>

<button onclick={() => (f1 = fork(() => { a = true; }))}>fork 1</button>
<button onclick={() => (b = false)}>hide</button>
<button onclick={() => (f2 = fork(() => { c = true; }))}>fork 2</button>
<button onclick={() => f2.discard()}>discard 2</button>
<button onclick={() => f1.commit()}>commit 1</button>

<output>
	{#if a || b || c}
		<div transition:custom onintrostart={() => console.log('introstart')}>hi</div>
	{/if}
</output>
