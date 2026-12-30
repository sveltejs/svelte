<script lang="ts">
	import Comp from './Comp.svelte';

	interface Props {
		a: string;
		key: 'key';
		size: number;
		Shape: Shape;
		[key: string]: any
	}

	let {
		...props
	}: Props = $props();

	interface Shape {
		a: string;
		[props.key]: string;
	}
	interface Square extends Shape {}
	class Circle implements Shape {
		a = '';
		key = '';
	}
	enum Size {
		Small = props.size,
		Large = props.size + 1
	}
	function shadow(a: string) {
		return a as string;
	}
	const cast = props.a as string;
	const asserted = props.a!;
	const shape: Shape = { a: props.a, key: props.key };
	type A = typeof props.a;
	type L = typeof props.a.length;
	console.log(props.b);
</script>

{#each [props.a!] as a}{a as string}{/each}

<Comp>{#snippet children({ a })}
		{a} {a as string} {a!}	{/snippet}
</Comp>
<Comp>{#snippet children({ b: a })}
		{a!} {b!}	{/snippet}
</Comp>
{props.a!}