<script>
	let { toString, constructor: ctor } = $props();

	/** @param {any} value */
	const name = (value) => (typeof value === 'function' ? value.name : value);
</script>

<p>{name(toString)} {name(ctor)}</p>
