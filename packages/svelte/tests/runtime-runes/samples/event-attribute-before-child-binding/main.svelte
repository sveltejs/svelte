<script>
	let a = $state('');
	let b = $state('');
	let open = $state(true);

	function complete(id) {
		document.getElementById(id).dispatchEvent(new Event('complete'));
	}
</script>

<form id="form" oncomplete={() => console.log('form')}>
	<input
		bind:value={
			() => a,
			(value) => {
				a = value;
				complete('form');
			}
		}
	/>
</form>

<!-- the binding on the element itself does not listen to this event -->
<details id="details" bind:open oncomplete={() => console.log('details')}>
	<summary>summary</summary>
	<input
		bind:value={
			() => b,
			(value) => {
				b = value;
				complete('details');
			}
		}
	/>
</details>
