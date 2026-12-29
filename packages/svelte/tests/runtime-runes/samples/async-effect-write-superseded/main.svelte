<script lang="ts">
	import Child from './Child.svelte';

	const delays: Record<string, number> = { p: 2, b: 4 };
	let tag = $state('p');

	function load(value: string) {
		if (value === 'i') return value;
		return new Promise<string>((fulfil) => setTimeout(() => fulfil(value), delays[value]));
	}

	$effect(() => {
		tag = 'b';
	});
</script>

<output>
	<svelte:element this={tag}>
		<Child onmount={() => (tag = 'i')} />
	</svelte:element>

	{await load(tag)}
</output>
