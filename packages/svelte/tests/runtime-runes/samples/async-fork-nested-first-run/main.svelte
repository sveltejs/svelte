<script lang="ts">
	import { fork } from 'svelte';

	let outer = $state(false);
	let inner = $state(false);
	let f: ReturnType<typeof fork>;

	function render() {
		console.log('render');
		return 'hi';
	}
</script>

<button onclick={() => (f = fork(() => { outer = true; inner = true; }))}>fork</button>
<button onclick={() => (outer = true)}>reveal outer</button>
<button onclick={() => f.commit()}>commit</button>

<output>
	{#if outer}
		<div>{#if inner}<span>{render()}</span>{/if}</div>
	{/if}
</output>
