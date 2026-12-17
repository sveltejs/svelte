<script lang="ts">
	let show = $state(false);
	let data = $state.raw<{ id: string } | null>(null);
	const id = $derived(data!.id);
	const pending = new Promise<string>(() => {});
</script>

<button onclick={() => (show = true)}>show</button>
<button onclick={() => (data = { id: 'a' })}>a</button>
<button onclick={() => (data = { id: 'b' })}>b</button>

{await (show ? pending : '')}
<output>{$state.eager(show ? id : 'hidden')}</output>
