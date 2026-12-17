<script>
	import Foo, { Bar } from './Somewhere.svelte';
	import Baz from './somewhereelse';

	let Buzz;

	new Foo({ target: null });
	new Foo({}); // also a false negative to be really sure we don't get false positives
	new Foo();
	new Bar({ target: null });
	new Baz({ target: null });
	new Buzz({ target: null });

	const app = new Foo({ target });
	function start() {
		return new Foo({ target });
	}
</script>
