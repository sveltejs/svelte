<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let other = $state(0);
	let outer = $state(true);
	let a = $state(false);
	let b = $state(true);
	let pending = $state(false);
	let resolve: () => void;

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) {
			a = true;
			pending = true;
		}
	});

	$effect(() => {
		if (count > 0) other = 2;
	});

	$effect(() => {
		if (count > 0) outer = false;
	});

	function load(pending: boolean) {
		return pending ? new Promise<string>((r) => (resolve = () => r('done'))) : 'idle';
	}
</script>

<button onclick={() => count++}>increment</button>
<button onclick={() => (b = false)}>hide</button>
<button onclick={() => resolve()}>resolve</button>

{#if outer}
	{#if [a, b].includes(true)}
		<Child read={() => `other=${other}`} />
	{:else}
		<p>else</p>
	{/if}
{/if}

<i>{await load(pending)}</i>
