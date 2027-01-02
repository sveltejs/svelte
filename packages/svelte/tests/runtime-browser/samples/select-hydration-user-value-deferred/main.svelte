<script>
	let { client = 'a' } = $props();

	let action = $state('a');

	let bound = $state('c');
	let reset = $state('a');

	// svelte-ignore state_referenced_locally
	let agreed = $state(client);
	let options = $state(['a', 'b', 'c']);

	let input = $state('a');
	let events = $state([]);

	/** @param {HTMLElement} node */
	function noop(node) {}
</script>

<!-- an action defers the binding until after hydration -->
<!-- svelte-ignore action_deprecated -->
<select id="action" use:noop bind:value={action}>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<!-- the options' own `selected` is updated before the binding runs -->
<select id="selected" bind:value={bound}>
	<option value="a" selected={reset === 'a'}>A</option>
	<option value="b" selected={reset === 'b'}>B</option>
	<option value="c" selected={reset === 'c'}>C</option>
</select>

<!-- the client can start out with the value the user picked -->
<select id="agreed" value={agreed} onchange={(e) => (agreed = e.currentTarget.value)}>
	{#each options as option}<option value={option}>{option}</option>{/each}
</select>

<select
	id="input"
	value={input}
	oninput={(e) => {
		input = e.currentTarget.value;
		events.push('input');
	}}
	onchange={() => events.push('change')}
>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<button id="reorder" onclick={() => (options = ['c', 'a', 'b'])}>reorder</button>
<button id="clear" onclick={() => (agreed = undefined)}>clear</button>

<output>{JSON.stringify({ action, bound, agreed: String(agreed), input, events })}</output>
