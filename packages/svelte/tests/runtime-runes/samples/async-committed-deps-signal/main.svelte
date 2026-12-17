<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let use_b = $state(false);
	let a = $state(1);
	let b = $state(2);
	const selected = $derived({ value: use_b ? b : a, signal: getAbortSignal() });

	function run() {
		use_b = true;
		const before = selected;
		a++;
		console.log(before === selected, before.signal.aborted);
	}
</script>

<button onclick={run}>switch</button>
<output>{selected.value}</output>
