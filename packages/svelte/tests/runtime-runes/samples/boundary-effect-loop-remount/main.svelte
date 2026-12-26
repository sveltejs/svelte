<script lang="ts">
	let attempt = $state(0);

	function loop() {
		let n = $state(0);
		$effect(() => {
			n++;
		});

		return () => {
			// Bound retries so a regression doesn't hang the test runner
			if (attempt < 3) attempt++;
		};
	}
</script>

{#key attempt}
	<svelte:boundary>
		<div {@attach loop}></div>
		{#snippet failed()}failed{/snippet}
	</svelte:boundary>
{/key}
