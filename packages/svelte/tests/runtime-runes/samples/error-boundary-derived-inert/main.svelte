<script lang="ts">
	let n = $state(0);
</script>

<button onclick={() => n++}>update</button>

<output>
	<svelte:boundary>
		{let a = $derived.by(() => {
			if (n > 0) throw new Error('boom');
			return n;
		})}

		{let b = $derived(a + 1)}

		<p>{b}</p>

		{#snippet failed(e)}
			<p>{e.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
