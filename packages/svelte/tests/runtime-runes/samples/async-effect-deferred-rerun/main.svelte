<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let trigger = $state(false);
	let show = $state(false);
	let enabled = $state(true);
	let resolve: () => void;
	const ready = new Promise<void>((r) => (resolve = r));

	$effect(() => {
		show = trigger;
	});

	$effect(() => {
		if (!enabled) {
			console.log('disabled');
			return;
		}

		console.log(trigger, show);
		getAbortSignal().onabort = () => console.log('abort');
		return () => console.log('cleanup');
	});
</script>

<button onclick={() => (trigger = true)}>show</button>
<button onclick={() => (enabled = false)}>disable</button>
<button onclick={() => resolve()}>resolve</button>

{#if show}
	{await ready}
	<p>ready</p>
{/if}
