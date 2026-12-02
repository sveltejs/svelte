<script lang="ts">
	let count = $state(0);
</script>

<button onclick={() => count++}>Increment</button>
{$inspect(count)}
{$inspect(count).with(() => { debugger; })}
{#each [count] as value}
	<span>{$inspect(value).with((type, value) => console.log('scoped', type, value))}</span>
{/each}
<output>{count}</output>
