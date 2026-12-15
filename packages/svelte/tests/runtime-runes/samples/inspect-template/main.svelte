<script lang="ts">
	let count = $state(0);
</script>

<svelte:head>
	<title
		>Inspection {$inspect(count).with(
			(type, value) => (console.log('title', type, value), 'ignored')
		)}</title
	>
</svelte:head>

<button onclick={() => count++}>Increment</button>
{$inspect(count)}
{#each [count] as value}
	<span
		>
			{$inspect(value).with((type, value) => (console.log('scoped', type, value), 'ignored'))}
		</span
	>
{/each}
<table>
	<tbody>
		{#each [count] as value}
			{$inspect(value).with((type, value) => console.log('table', type, value))}
			<tr><td>{value}</td></tr>
		{/each}
	</tbody>
</table>
<select>
	<option>{$inspect(count).with((type, value) => console.log('option', type, value))}</option>
</select>
<output>{count}</output>
