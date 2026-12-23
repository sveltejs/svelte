<script lang="ts">
	let count = $state(0);
</script>

<svelte:head>
	<title>Inspection {$inspect(count)}{$inspect(count).with(() => { debugger; })}</title>
</svelte:head>

<button onclick={() => count++}>Increment</button>
{$inspect((console.log('argument'), count))}
{$inspect(count).with(() => { debugger; })}
{#each [count] as value}
	<span>{$inspect(value).with((type, value) => console.log('scoped', type, value))}</span>
{/each}
<select>
	<option>{$inspect((console.log('option argument'), count))}</option>
	<option>{$inspect(count).with(() => console.log('option callback'))}</option>
</select>
<output>{count}</output>
