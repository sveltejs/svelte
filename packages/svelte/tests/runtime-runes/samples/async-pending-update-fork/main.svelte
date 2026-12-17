<script lang="ts">
	import { fork } from 'svelte';

	let show = $state(false);
	let preview = $state(false);
	let text = $state('a');
	let f: ReturnType<typeof fork>;
	const queue: Array<() => void> = [];

	function wait(value: string) {
		return new Promise<string>((resolve) => queue.push(() => resolve(value)));
	}
</script>

<button onclick={() => (show = true)}>show</button>
<button onclick={() => (f = fork(() => (preview = true)))}>preload</button>
<button onclick={() => (text += 'a')}>edit</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => queue.shift()?.()}>resolve</button>

<output>{#if show}{await wait(text)}{/if}</output>
{#if preview}<span>{text}</span>{/if}
