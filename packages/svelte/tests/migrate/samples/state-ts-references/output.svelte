<script lang="ts">
	interface Props {
		options: number[];
	}

	let { options }: Props = $props();

	let count: number | null = $state(0);
	let name = $state('');
	let timer = 0;

	function update() {
		count = (count ?? 0) + 1;
		name = 'world';
		timer = 1;
	}

	// a type is not read
	let total: number = $derived(sum(options) as typeof average);
	let average: number = $derived(total / options.length);

	function sum(values: number[]) {
		return values.reduce((a, b) => a + b, 0) as typeof timer;
	}
	
	
</script>

<button onclick={update}>{count as number}</button>
<p>{name!} {average as typeof timer}</p>