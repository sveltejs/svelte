<script lang="ts">
	let date = $state<string | null>('2026-12-24');
	let quantity = $state<number | null>(null);
</script>

<input type="date" bind:value={() => date ?? undefined, (v) => (date = v || null)} />
<input type="number" bind:value={() => quantity ?? undefined, (v) => (quantity = v)} />
