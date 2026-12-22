<script>
	let { initial = 42 } = $props();
	let count = $state(0);
	const { value = { toString: () => count } } = () => {};
	const { ...rest } = 42;
	let state = $state(rest);
	// svelte-ignore state_referenced_locally
	let prop_state = $state(initial);
</script>

<button
	onclick={() => {
		count += 1;
		state.count = count;
		prop_state.count = count;
	}}>increment</button
>
<p>{value}</p>
<p>{state.count ?? 0}</p>
<p>{prop_state.count}</p>
