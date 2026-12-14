<script lang="ts">
	let counts = $state([0, 0, 0, 0]);
</script>

{#each counts as n, i}
	<section>
		<svelte:boundary>
			{let a = $derived.by(() => {
				if (n > 0) throw new Error('boom');
				return n;
			})}

			{let b = $derived(a + 1)}
			{let c = $derived(n * 2)}

			<button onclick={() => b = 10}>assign</button>
			<button onclick={() => counts[i]++}>update</button>
			<output>{b + c}</output>

			{#snippet failed(e)}
				<output>{e.message}</output>
			{/snippet}
		</svelte:boundary>
	</section>
{/each}
