<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('offset', 1);

	function setup(value: number) {
		return value + getContext<number>('offset');
	}

	const result = setup(await Promise.resolve(42));
	let total = 0;
	for (const value of [1, 2]) {
		total += setup(value);
		await 0;
	}
</script>

<output>{result}:{total}</output>
