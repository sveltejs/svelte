<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let n = $state(0);
	const gate = Promise.withResolvers<void>();
	const interim = $derived.by(() => {
		getAbortSignal().onabort = () => console.log('gone');
		return 1;
	});
	const selected = $derived(n === 1 ? interim : n);

	function run() {
		n = 1;
		console.log(selected);
		n = 2;
		console.log(selected);
	}
</script>

<button onclick={run}>switch</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if n}{await gate.promise}{/if}
<output>{selected}</output>
