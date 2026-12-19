<script lang="ts">
	import { fork, type Fork } from 'svelte';

	let id = $state(0);
	let other = $state(0);
	const values = $state([false, true, false]);

	const offset = $derived(other * 2);
	const selected = $derived(values[offset || id]);

	let a: Fork, b: Fork;
	let waiting = $state(false);
	const pending = Promise.withResolvers<void>();

	function reset() {
		id = 0;
		values[1] = true;
	}
</script>

<button onclick={() => a = fork(() => id = 1)}>fork a</button>
<button onclick={() => b = fork(() => other = 1)}>fork b</button>
<button onclick={() => a.commit()}>commit a</button>
<button onclick={() => b.discard()}>discard b</button>
<button onclick={() => values[1] = false}>change</button>
<button onclick={reset}>reset</button>
<button onclick={() => waiting = true}>wait</button>
<button onclick={() => pending.resolve()}>resolve</button>
{#if waiting}{await pending.promise}{/if}
<output>
	{#if selected}yes{:else}no{/if}
</output>
