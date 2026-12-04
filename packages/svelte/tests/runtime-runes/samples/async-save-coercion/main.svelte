<script lang="ts">
	import { SvelteDate } from 'svelte/reactivity';

	const date = new SvelteDate(0);
	const promise = Promise.resolve(date);

	const diff = $derived((await Promise.resolve(1000)) - Number(date));
	const subtracted = $derived((await Promise.resolve(1000)) - (date as unknown as number));
	const unary = $derived(+(await promise));
	const compared = $derived((await promise) > (50 as unknown as SvelteDate));
</script>

<button onclick={() => date.setTime(100)}>change</button>
<output>{diff} {subtracted} {unary} {compared}</output>
