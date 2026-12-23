<script>
	export let a;
	export let b;

	function shadow(a) {
		return a;
	}
	const arrow = (a) => a;
	function destructure() {
		const { a, ...rest } = $$props;
		return { a, rest };
	}
	const keys = { a: 1, b() {}, [a]: 2 };
	const short = { a, b };
	const computed = keys[a];
</script>

{a} {b}
{#each a.items as a}{a}{/each}
{#await b then a}{a}{/await}
{#snippet s(a)}{a}{/snippet}
