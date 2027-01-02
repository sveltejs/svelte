<script lang="ts">
	let seat = $state(1);
	let active = $state(1);
	let el = $state<HTMLDivElement | null>(null);

	$effect(() => {
		active = seat;
	});

	$effect(() => {
		console.log(seat, active, el?.textContent ?? null);
		return () => console.log('cleanup', seat, active);
	});
</script>

<button onclick={() => (seat = 2)}>switch</button>

{#key active}
	<div bind:this={el}>{active}</div>
{/key}
