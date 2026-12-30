<script lang="ts">
	let todos = $state([{ text: 'a' }, { text: '' }]);
	let log = $state<string[]>([]);
</script>

<svelte:window onkeydown={(e) => log.push(`window ${e.key}`)} />
<div onkeydown={(e) => log.push(`div ${e.key}`)}>
	{#each todos as _, i}
		<input
			bind:value={todos[i].text}
			onkeydown={(e) => e.key === 'Backspace' && todos[i].text === '' && todos.splice(i, 1)}
		/>
	{/each}
</div>
<output>{log.join(', ')}|{todos.length}</output>
