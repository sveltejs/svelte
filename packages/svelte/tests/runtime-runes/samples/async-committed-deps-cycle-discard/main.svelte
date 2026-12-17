<script lang="ts">
	import { fork, getAbortSignal } from 'svelte';

	let show = $state(true);
	let flag = $state(false);
	const a: number = $derived.by(() => {
		const name = flag ? 'fork' : 'displayed';
		getAbortSignal().onabort = () => console.log(name);
		return flag ? b : 1;
	});
	const b: number = $derived(flag ? 2 : a);

	function speculate() {
		fork(() => {
			flag = true;
			void a;
		}).discard();
	}
</script>

<button onclick={speculate}>fork</button>
<button onclick={() => show = false}>hide</button>
{#if show}<output>{a} {b}</output>{/if}
