<script lang="ts">
	import { crossfade } from 'svelte/transition';

	let done = $state(false);

	const [send, receive] = crossfade({
		duration: 100,
		fallback(node) {
			console.log(`fallback ${node.textContent}`);
			return { duration: 100 };
		}
	});
</script>

<button onclick={() => (done = !done)}>move</button>

{#if !done}<p in:receive={{ key: 1 }} out:send={{ key: 1 }}>todo</p>{/if}
{#if done}<p in:receive={{ key: 1 }} out:send={{ key: 1 }}>done</p>{/if}
