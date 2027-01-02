<script lang="ts">
	import { flushSync } from 'svelte';

	let run = $state(false);
	let show = $state(true);
	let count = $state(0);
	let object = $state<{ message: string } | null>({ message: 'hello' });

	function render(message: string) {
		console.log(`${message} ${count}`);
		return message;
	}

	$effect(() => {
		if (!run) return;

		flushSync(() => {
			show = false;
			count = 1;
		});
	});
</script>

<button onclick={() => (run = true)}>run</button>

{#if show}
	<i {@attach () => () => (object = null)}></i>
{/if}

{#if object}
	{render(object.message)}
{/if}
