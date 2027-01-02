<script>
	import Child from './Child.svelte';

	let calls = 0;
	const attrs = { toString: String };
	const options = {
		get attrs() {
			calls += 1;
			return attrs;
		}
	};
</script>

<Child depth={12} {...options.attrs} />
<p>{calls < 50 ? 'ok' : calls}</p>
