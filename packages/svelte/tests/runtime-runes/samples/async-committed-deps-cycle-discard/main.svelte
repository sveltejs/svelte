<script lang="ts">
	import { fork, getAbortSignal, type Fork } from 'svelte';

	let pending: Fork;
	let show = $state(true);
	let flag = $state(false);
	const a: number = $derived.by(() => {
		const name = flag ? 'fork' : 'displayed';
		getAbortSignal().onabort = () => console.log(name);
		return flag ? b : 1;
	});
	const b: number = $derived(flag ? 2 : a);

	function speculate() {
		pending = fork(() => {
			flag = true;
			void a;
		});
	}
</script>

<button onclick={speculate}>fork</button>
<button onclick={() => pending.discard()}>discard</button>
<button onclick={() => show = !show}>toggle</button>
<button onclick={() => fork(() => show = true).commit()}>commit</button>
{#if show && b}<output>{b}</output>{/if}
