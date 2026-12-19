<script lang="ts">
	export let a: string;

	interface Shape {
		a: string;
	}
	function shadow(a: string) {
		return a as string;
	}
	const cast = a as string;
	const asserted = a!;
	const shape: Shape = { a };
	type A = typeof a;
	type L = typeof a.length;
	console.log($$props.b);
</script>

{#each [a!] as a}{a as string}{/each}
