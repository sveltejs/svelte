<script>
	let html = $state();
	let label = $state('Normal');

	/** @param {string} value */
	const shout = (value) => value.toUpperCase();
</script>

<button onclick={() => (label = 'Urgent')}>update</button>

<div contenteditable="true" bind:innerHTML={html}>
	Priority: <select contenteditable="false"><option>{label}</option><option>{shout(label)}</option></select>
</div>

<p>{html}</p>
