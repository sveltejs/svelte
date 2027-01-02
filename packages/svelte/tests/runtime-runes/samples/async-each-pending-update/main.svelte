<script lang="ts">
	let messages = $state<{ text: string }[]>([]);
	const queue: Array<() => void> = [];

	function render(value: string) {
		return new Promise<string>((resolve) => queue.push(() => resolve(value)));
	}
</script>

<button onclick={() => messages.push({ text: 'a' })}>send</button>
<button onclick={() => (messages[0].text += 'a')}>append</button>
<button onclick={() => queue.shift()?.()}>resolve</button>

<output>
	{#each messages as message}
		<p>{message.text} {await render(message.text)}</p>
	{/each}
</output>
