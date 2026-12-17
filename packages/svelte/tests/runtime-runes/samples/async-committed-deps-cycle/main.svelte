<script lang="ts">
	let flag = $state(false);
	let x = $state(0);
	const a: number = $derived(flag ? b : 1);
	const b: number = $derived(flag ? x : a);

	function run() {
		flag = true;
		console.log(a);
		x++;
	}
</script>

<button onclick={run}>switch</button>
<output>{a} {b}</output>
