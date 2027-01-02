<script>
	import Child from './Child.svelte';

	export let initial;
	let value = initial;
	let other_runs = 0;

	$: $$restProps.other, other_runs++;

	const shared = ['shared'];
</script>

<Child {value} {...$$restProps} />
<p class="meta">{String($$restProps.disabled)}|{other_runs}</p>

<button class="disable" on:click={() => ($$restProps.disabled = true)}>disable</button>
<button class="set-value" on:click={() => ($$restProps.value = ['from-rest'])}>set value</button>
<button class="set-shared" on:click={() => ($$restProps.value = shared)}>set shared</button>
<button class="mutate-shared" on:click={() => { shared.push('more'); $$restProps.value = shared; }}>mutate shared</button>
<button class="delete-value" on:click={() => delete $$restProps.value}>delete value</button>
