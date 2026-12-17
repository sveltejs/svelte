<script lang="ts">
	import { fork } from 'svelte';

	let show = $state(true);
	let keep = $state(false);
	let f: ReturnType<typeof fork>;

	function intro(node: Element) {
		console.log(`${node.textContent}: ${node.isConnected}`);
		return { duration: 0 };
	}
</script>

<button onclick={() => (f = fork(() => { keep = true; }))}>fork</button>
<button onclick={() => (show = false)}>hide</button>
<button onclick={() => f.commit()}>commit</button>

<output>
	{#each keep || show ? [1, 2, 3] : [2] as item (item)}
		<p in:intro>{item}</p>
	{/each}
</output>
