<script lang="ts">
	function make() {
		return class {
			[key];

			constructor() {
				this.x = $state(42);
			}
		};
	}

	let threw = false;
	try {
		make();
	} catch (error) {
		threw = error instanceof ReferenceError;
	}

	const key = 'x';
	const Foo = make();
</script>

<output>{threw} {new Foo().x}</output>
