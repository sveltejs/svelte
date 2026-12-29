<script lang="ts">
	let editing = $state(true);
	let user = $state({ id: 1 });
</script>

<button onclick={() => (editing = false)}>close</button>
<output>
	{#if editing}
		<i {@attach () => () => (user = { id: 2 })}></i>
	{:else}
		<div {@attach () => console.log('parent')}>
			{#if user}
				<b {@attach () => console.log('child')}>{user.id}</b>
			{/if}
		</div>
	{/if}
</output>
