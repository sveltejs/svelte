<script lang="ts">
	import { fork } from 'svelte';

	const object = $state<{ x?: number }>({ x: 1 });
	let show = $state(false);

	$effect(() => {
		$inspect.trace('traced');
		if (show) void object.x;
	});
</script>

<output>{show ? object.x : ''}</output>

<button onclick={() => fork(() => delete object.x).discard()}>discard</button>
<button onclick={() => (show = true)}>show</button>
