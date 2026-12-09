<script>
	let { getX, getDouble } = $props();

	$effect(() => {
		console.log(`setup: x=${getX()} double=${getDouble()}`);

		return () => {
			console.log(`teardown: x=${getX()} double=${getDouble()}`);
			console.log(`eager: x=${$state.eager(getX())}`);
		};
	});
</script>

<p>child</p>
