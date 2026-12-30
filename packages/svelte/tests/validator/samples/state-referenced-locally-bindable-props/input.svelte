<script lang="ts">
	let { test = $bindable(), other = $bindable(test) } = $props();

	const test2 = `${test}2`;
	const test_state = $state(test);
	const test_derived = $derived(test);
	console.log(test);
	console.log(test2, test_state, test_derived);

	// writes are okay
	test = 'updated';
	other = 'updated';
</script>

<p>{test}</p>
<p>{test2}</p>
