<script lang="ts">
	export let options: number[];

	let count: number | null = 0;
	let name = '';
	let timer = 0;

	function update() {
		count = (count ?? 0) + 1;
		name = 'world';
		timer = 1;
	}

	// a type is not read
	let total: number;
	let average: number;
	$: total = sum(options) as typeof average;
	$: average = total / options.length;

	function sum(values: number[]) {
		return values.reduce((a, b) => a + b, 0) as typeof timer;
	}
</script>

<button on:click={update}>{count as number}</button>
<p>{name!} {average as typeof timer}</p>
