<script lang="ts">
	let open = $state(true);
	let focused = $state(false);
	let value = $state('');

	function validate(v: string) {
		value = v;
		if (v.length === 6) {
			document.getElementById('pin')?.blur();
			document.getElementById('details')?.dispatchEvent(new Event('complete', { bubbles: true }));
		}
	}
</script>

<form oncomplete={() => console.log('form')}>
	<details id="details" bind:open oncomplete={() => console.log('details')}>
		<summary>summary</summary>
		<input id="pin" bind:focused onblur={() => console.log('blur', focused)} bind:value={() => value, validate} />
	</details>
</form>
