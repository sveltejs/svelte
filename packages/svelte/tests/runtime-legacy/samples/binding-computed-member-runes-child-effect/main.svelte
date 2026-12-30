<script>
	import { writable } from 'svelte/store';
	import Child from './Child.svelte';
	import { imported } from './app.js';

	let local = { items: [''], selected: 0 };
	let callback = { items: [0], selected: 0 };
	let store = writable({ items: [''], selected: 0 });
	let groups = { items: [['']], selected: 0 };
	let rows = { items: [['']], selected: 0 };
	let objects = [{ items: [''], selected: 0 }];
	let destructured = [{ items: [''], selected: 0 }];
	let keys = { items: [{ a: '' }], selected: 'a' };
	let nested = { items: [{ items: [['']], selected: 0 }] };
	let counts = { items: [[0]], selected: 0 };
</script>

<Child bind:value={imported.items[imported.selected]} />
<Child bind:value={local.items[local.selected]} />
<Child onchange={() => callback.items[callback.selected]++} />
<Child bind:value={$store.items[$store.selected]} />
{#each groups.items[groups.selected] as item}<Child bind:value={item} />{/each}
{#each rows.items as row}<Child bind:value={row[rows.selected]} />{/each}
{#each objects as object}<Child bind:value={object.items[object.selected]} />{/each}
{#each destructured as { items, selected }}<Child bind:value={items[selected]} />{/each}
{#each keys.items as { [keys.selected]: value }}<Child bind:value />{/each}
{#each nested.items as { items, selected }}
	{#each items as item}<Child bind:value={item[selected]} />{/each}
{/each}
{#each counts.items[counts.selected] as count}<Child onchange={() => count++} />{/each}

<p>imported: {imported.items[0]}</p>
<p>local: {local.items[0]}</p>
<p>callback: {callback.items[0]}</p>
<p>store: {$store.items[0]}</p>
<p>groups: {groups.items[0][0]}</p>
<p>rows: {rows.items[0][0]}</p>
<p>objects: {objects[0].items[0]}</p>
<p>destructured: {destructured[0].items[0]}</p>
<p>keys: {keys.items[0].a}</p>
<p>nested: {nested.items[0].items[0][0]}</p>
<p>counts: {counts.items[0][0]}</p>
