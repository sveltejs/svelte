<script>
	let { ...props } = $props();

	function shadow(a) {
		return a;
	}
	const arrow = (a) => a;
	function destructure() {
		const { a, ...rest } = props;
		return { a, rest };
	}
	const keys = { a: 1, b() {}, [props.a]: 2 };
	const short = { a: props.a, b: props.b };
	const computed = keys[props.a];
</script>

{props.a} {props.b}
{#each props.a.items as a}{a}{/each}
{#await props.b then a}{a}{/await}
{#snippet s(a)}{a}{/snippet}
