<script lang="ts">
	import { onMount } from 'svelte';

	let mounted = $state(0);

	function setup(value: number) {
		onMount(() => {
			mounted += value;
		});
		return value;
	}

	const result = setup(await Promise.resolve(42));
	setup(await Promise.resolve(await Promise.resolve(1)));
</script>

<output>{result}:{mounted}</output>
