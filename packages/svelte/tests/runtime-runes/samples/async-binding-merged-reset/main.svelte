<script lang="ts">
	let query = $state('');
	let shown = $derived(query.trim());
	let dirty = $state(false);
	const pending: Record<string, () => void> = {};

	function search(value: string) {
		if (!value) return value;
		return new Promise<string>((resolve) => {
			pending[value] = () => resolve(value);
		});
	}

	function edit(value: string) {
		query = value;
		dirty = true;
	}
</script>

<input bind:value={() => query, edit} onkeydown={(e) => {
	dirty = false;
	if (e.key === 'Escape') query = '';
}} />

<select bind:value={() => shown, value => query = value} onkeydown={(e) => {
	if (e.key === 'Escape') query = 'a';
}}>
	<option value="">empty</option>
	<option>a</option>
	<option>ab</option>
</select>

<button onclick={() => pending.a()}>resolve a</button>
<button onclick={() => pending.ab()}>resolve ab</button>
<output>{await search(query)}</output>
