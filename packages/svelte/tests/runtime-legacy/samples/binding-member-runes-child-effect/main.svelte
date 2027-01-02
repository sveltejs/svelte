<script>
	import Child from './Child.svelte';
	import { imported } from './app.js';

	let local = { value: '' };
	let nested = { items: [{ value: '' }] };
	let callback = { value: '' };
	let objects = [{ value: '' }];
	let strings = [''];
	let destructured = [{ value: '' }];
	let deep = [{ object: { value: '' } }];
</script>

<Child bind:value={imported.value} />
<Child bind:value={local.value} />
<Child bind:value={nested.items[0].value} />
<Child onchange={(value) => (callback.value = value)} />
{#each objects as object}<Child bind:value={object.value} />{/each}
{#each strings as string}<Child bind:value={string} />{/each}
{#each destructured as { value }}<Child bind:value />{/each}
{#each deep as { object }}<Child bind:value={object.value} />{/each}

<p>imported: {imported.value}</p>
<p>local: {local.value}</p>
<p>nested: {nested.items[0].value}</p>
<p>callback: {callback.value}</p>
<p>objects: {objects[0].value}</p>
<p>strings: {strings[0]}</p>
<p>destructured: {destructured[0].value}</p>
<p>deep: {deep[0].object.value}</p>
