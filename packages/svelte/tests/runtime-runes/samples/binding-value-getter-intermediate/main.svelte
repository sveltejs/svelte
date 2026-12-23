<script lang="ts">
	let n = $state<number | null>(1);

	$effect.pre(() => {
		if (n == null) n = 0;
	});
</script>

<input type="number" bind:value={() => n!.toFixed(2), (v) => (n = v as any)} />
