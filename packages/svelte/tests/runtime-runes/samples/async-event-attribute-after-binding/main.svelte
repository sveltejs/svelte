<script lang="ts">
	let { initial } = $props();
	let ready = false;
	let open = $state(await initial);
	ready = true;
</script>

<details bind:open ontoggle={() => console.log(ready ? open : 'pending')}>
	<summary>summary</summary>
</details>
