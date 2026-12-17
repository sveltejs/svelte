<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let unrelated = $state(false);
	const other = Promise.withResolvers<void>();
	let waiting = $state(false);
	const gate = Promise.withResolvers<void>();

	let previous = $state(10);
	let current = $state(20);
	const selected = $derived({ value: waiting ? current : previous });

	const initial = $derived.by(() => {
		getAbortSignal().addEventListener('abort', () => console.log('disconnected'));
		return 'initial';
	});
	const index = $derived(selected.value > 10 ? 1 : 0);
	const label = $derived(index ? 'current' : initial);

	function update_previous() {
		const before = selected;
		previous++;
		console.log(selected === before);
	}
</script>

<button onclick={() => unrelated = true}>start unrelated work</button>
<button onclick={() => waiting = true}>wait</button>
<button onclick={() => console.log([label, selected.value])}>peek</button>
<button onclick={() => gate.resolve()}>resolve</button>
<button onclick={() => current++}>update current</button>
<button onclick={update_previous}>update previous</button>
<button onclick={() => other.resolve()}>finish unrelated work</button>
{#if unrelated}{await other.promise}{/if}
{#if waiting}{await gate.promise}{/if}
<output>{label}: {selected.value}</output>
