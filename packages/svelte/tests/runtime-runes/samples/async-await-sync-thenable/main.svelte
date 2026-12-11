<script lang="ts">
	let open = $state(true);
	let fail = $state(false);
	const cached = {
		then(resolve: ((value: string) => void) | null, reject: (error: string) => void) {
			if (fail) reject('rejected');
			else resolve?.('cached');
		}
	};
</script>

<button onclick={() => { fail = false; open = true; }}>Open</button>
<button onclick={() => { fail = true; open = true; }}>Reject</button>
<button onclick={() => (open = false)}>Close</button>

<div>
	{#if open}
		{#await cached then value}
			<p>{value}</p>
		{:catch error}
			<p>{error}</p>
		{/await}
		<output>{await Promise.resolve('child')}</output>
	{/if}
</div>
