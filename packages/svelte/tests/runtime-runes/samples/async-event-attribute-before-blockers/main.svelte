<script>
	let open = $state(await new Promise((r) => setTimeout(() => r(false))));
</script>

<details bind:open ontoggle={() => console.log('toggle')}>
	<summary>summary</summary>
</details>
