<script lang="ts">
	let text = $state('a');
	let a = $state('a');
	let b = $state('a');

	$effect(() => {
		a = text;
	});

	$effect(() => {
		b = text;
	});
</script>

<button onclick={() => (text = 'a b')}>add</button>

<output>
	{#key b}
		{#each (a, b.split(' ')) as item, i}
			<i>{i}: {item}</i>
		{/each}
	{/key}
</output>
