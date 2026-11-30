<script>
	let count = $state(0);
	let double = $derived(count * 2);

	$effect(() => {
		console.log(`value in effect: ${count}`);

		return () => {
			// changing `count` from 1 to 2 causes the effect
			// to re-run, but inside here `count` is still `1`
			console.log(`value in teardown: ${count}`);
			console.log(`latest value: ${$state.eager(count)}`);
			console.log(`latest derived: ${$state.eager(double)}`);
		};
	});
</script>

<button onclick={() => count += 1}>{count}</button>
