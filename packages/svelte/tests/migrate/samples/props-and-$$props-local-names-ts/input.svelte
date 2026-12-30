<script lang="ts">
	import Comp from './Comp.svelte';

	export let a: string;
	export let key: 'key';
	export let size: number;
	export let Shape: Shape;

	interface Shape {
		a: string;
		[key]: string;
	}
	interface Square extends Shape {}
	class Circle implements Shape {
		a = '';
		key = '';
	}
	enum Size {
		Small = size,
		Large = size + 1
	}
	function shadow(a: string) {
		return a as string;
	}
	const cast = a as string;
	const asserted = a!;
	const shape: Shape = { a, key };
	type A = typeof a;
	type L = typeof a.length;
	console.log($$props.b);
</script>

{#each [a!] as a}{a as string}{/each}

<Comp let:a>{a} {a as string} {a!}</Comp>
<Comp let:b={a}>{a!} {b!}</Comp>
{a!}
