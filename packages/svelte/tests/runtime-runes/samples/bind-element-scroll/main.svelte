<script lang="ts">
	import { flushSync } from 'svelte';

	let y = $state<number | null>(null);
	let visible = $state(true);

	function get() {
		console.log('get');
		return y;
	}

	function set(value: number) {
		flushSync(() => (y = value));
		console.log(document.querySelector('output')?.textContent);
	}
</script>

{#if visible}
	<svelte:element this={'section'} {...{ id: 'list' }} bind:scrollTop={get, set} />
{/if}

<output>{y}</output>
<button onclick={() => (visible = !visible)}>toggle</button>
