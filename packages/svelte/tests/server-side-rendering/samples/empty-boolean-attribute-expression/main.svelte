<script>
	let { query = '', choice = 'a' } = $props();
</script>

<button disabled={query && query.length < 3}>Search</button>
<input type="checkbox" checked={query} />
<select bind:value={choice} disabled={query}>
	<option value="a" disabled={query}>A</option>
	<option value="b" selected={query}>B</option>
</select>
<input defaultValue="hi" disabled={query} />
<input type="checkbox" defaultChecked={query} />

<div hidden={query}></div>
<div itemscope={query}></div>
<select multiple={query}></select>
<select disabled="" value="a"></select>
<button {...{}} disabled={query}></button>
<svelte:element this={'button'} disabled={query}></svelte:element>
<my-element disabled={query}></my-element>
