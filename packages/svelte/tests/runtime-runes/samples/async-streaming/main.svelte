<script lang="ts">
	let messages = $state<{ text: string }[]>([]);
	const queue: Array<() => void> = [];

	function render(value: string) {
		console.log(value);
		return new Promise<string>((resolve) => queue.push(() => resolve(value)));
	}
</script>

<button onclick={() => messages.push({ text: 'a' })}>send</button>
<button onclick={() => messages[0].text += 'a'}>append</button>
<button onclick={() => queue.shift()?.()}>resolve first</button>
<button onclick={() => queue.pop()?.()}>resolve last</button>

<output>
	{#each messages as message}
		<p>sent</p>
		<p>{message.text} {await render(message.text)}</p>
	{/each}
</output>
