<script>
	const b = 2;
	const d = 4;
	/**
	 * @typedef {Object} Props
	 * @property {number} [a]
	 * @property {number} [cc]
	 * @property {number} [e]
	 */

	/** @type {Props} */
	let { a = 1, cc: c = 3, e = 5 } = $props();

	export { b, d };
</script>

{a}{b}{c}{d}{e}
