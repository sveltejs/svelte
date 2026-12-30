<script lang="ts">
	interface Props {
		a: string;
		b: { [key: string]: string };
		class: string;
		[key: string]: any
	}

	let { ...props }: Props = $props();
	

	// variables that become state
	let draft = $state(props.initial);
	let text = $state(props.a);
	let copy = $state({ a: props.a, class_name: props.class }), key = $state(props.b[props.a]);

	// several variables in one statement
	const first = { a: props.a }, second = props.b[props.a], third = props.a;
	const options = { class_name: props.class }, last = props.class;

	function reset() {
		draft = 'ok';
		text = props.a;
		copy = { a: props.a, class_name: props.class };
		key = props.class;
	}
</script>

<button onclick={reset} class={props.class}>{draft!} {text} {copy.a} {key as string}</button>
{first.a} {second} {third} {options.class_name} {last}