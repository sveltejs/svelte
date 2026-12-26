<script lang="ts">
	let left = $state(0);

	function loop() {
		let n = $state(0);
		$effect(() => {
			n++;
		});

		return () => {
			left++;
		};
	}
</script>

<svelte:boundary>
	<div {@attach loop}></div>
	{#snippet failed()}first failed{/snippet}
</svelte:boundary>

<svelte:boundary>
	<p>left: {left}</p>
	{#snippet failed()}second failed{/snippet}
</svelte:boundary>
