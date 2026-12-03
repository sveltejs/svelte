<script lang="ts">
	let max = $state(12);
	let value = $state(12);

	$effect(() => {
		if (value > max) value = max;
	});
</script>

<button onclick={() => (max = 11)}>11</button>
<button onclick={() => (max = 14)}>14</button>

<progress {value} {max}></progress>
<progress {...{ value, max }}></progress>
<svelte:element this={'progress'} {value} {max}></svelte:element>

<meter {value} {max}></meter>
<meter {...{ value, max }}></meter>
<svelte:element this={'meter'} {value} {max}></svelte:element>

<progress value={0}></progress>
<progress {...{ value: 0 }}></progress>
