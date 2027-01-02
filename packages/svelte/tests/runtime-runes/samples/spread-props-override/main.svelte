<script>
	import Child from './child.svelte';

	let prefix = '';
	const extra = { length: 1 };
	const fixed = Object.defineProperty({}, 'length', { value: 2, enumerable: true });
</script>

<Child {...(prefix && extra)} length={5} />
<Child {...fixed} length={6} />
