<script lang="ts">
	let date = $state<string | null>('2026-12-24');
	let quantity = $state<number | null>(null);
	let form = $state<{ at: string | null }>({ at: '2026-12-24T10:30' });
</script>

<input type="date" bind:value={() => date ?? undefined, (v) => (date = v || null)} />
<input type="number" bind:value={() => quantity ?? undefined, (v) => (quantity = v)} />
<input type="datetime-local" bind:value={form.at} />
<button onclick={() => (form = { at: null })}>reset</button>
