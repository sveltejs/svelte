<script lang="ts">
	const range = [0, 10];
	let selected = $state<number[][]>([]);
</script>

<input type="checkbox" value={range} bind:group={selected} />
<output>{JSON.stringify(selected)}</output>
