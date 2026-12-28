<script lang="ts">
	import { SvelteDate } from 'svelte/reactivity';

	const date = new SvelteDate(0);

	function format() {
		try {
			return date.toISOString();
		} catch {
			return 'invalid';
		}
	}
</script>

<button onclick={() => date.setTime(NaN)}>invalid</button>
<button onclick={() => date.setTime(1000)}>valid</button>

<output>{format()}</output>
