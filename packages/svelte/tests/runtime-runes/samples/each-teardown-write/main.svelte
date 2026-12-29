<script lang="ts">
	let items = $state(['a']);
</script>

<button onclick={() => (items = [])}>clear</button>

<output>
	{#each items as item (item)}
		<p {@attach () => () => (items = ['b'])}>{item}</p>
	{/each}
</output>
