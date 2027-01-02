<script lang="ts">
	import { flushSync } from 'svelte';
	import Child from './Child.svelte';

	let page = $state(0);
	let mode = $state('');
	let show = $state(false);

	const get = () => page * innerHeight;

	function set(y: number) {
		const update = () => (page = Math.floor(y / innerHeight));

		if (mode === 'later') requestAnimationFrame(update);
		else update();

		if (mode === 'sync') flushSync();
	}
</script>

<svelte:window bind:scrollY={get, set} />

<div style="position: fixed">
	<output>{page}</output>
	<button onclick={() => (page = 3)}>last</button>
	<button onclick={() => (page = 1)}>previous</button>
	<button onclick={() => (page = 2)}>next</button>
	<button onclick={() => ((mode = 'later'), (page = 3))}>later</button>
	<button onclick={() => ((mode = ''), (show = true), (page = 3))}>mount</button>
	<button onclick={() => ((mode = 'sync'), (page = 3))}>sync</button>
</div>
<div style="height: 350vh"></div>

{#if show}
	<Child {get} {set} />
{/if}
