<script lang="ts">
	export let a: string;
	export let b: { [key: string]: string };
	let class_name: string;
	export { class_name as class };

	// variables that become state
	let draft = $$props.initial;
	let text = a;
	let copy = { a, class_name }, key = b[a];

	// several variables in one statement
	const first = { a }, second = b[a], third = a;
	const options = { class_name }, last = class_name;

	function reset() {
		draft = 'ok';
		text = a;
		copy = { a, class_name };
		key = class_name;
	}
</script>

<button on:click={reset} class={class_name}>{draft!} {text} {copy.a} {key as string}</button>
{first.a} {second} {third} {options.class_name} {last}
