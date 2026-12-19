<script lang="ts">
	let open = $state(false);
	let details = $state(false);
	let count = $state(0);
	const pending = new Promise(() => {});
</script>

<button onclick={() => (open = true)}>open</button>
<button onclick={() => (details = true)}>details</button>
<button onclick={() => { details = false; count++; }}>reset</button>
<output>{count}</output>
{#if open}
	{await pending}
	{#if details}details{/if}
{/if}
