<script lang="ts">
	interface Props {
		a: string;
		[key: string]: any
	}

	let { ...props }: Props = $props();

	interface Shape {
		a: string;
	}
	function shadow(a: string) {
		return a as string;
	}
	const cast = props.a as string;
	const asserted = props.a!;
	const shape: Shape = { a: props.a };
	type A = typeof props.a;
	type L = typeof props.a.length;
	console.log(props.b);
</script>

{#each [props.a!] as a}{a as string}{/each}
