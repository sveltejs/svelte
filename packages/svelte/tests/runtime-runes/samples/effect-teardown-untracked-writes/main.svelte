<script lang="ts">
	let count = $state(0);

	$effect(() => {
		const i = count;
		let payload = $state.raw<{ i: number }>();

		return () => {
			payload = { i };
			console.log(new WeakRef(payload));
		};
	});
</script>

<button onclick={() => count++}>next</button>
