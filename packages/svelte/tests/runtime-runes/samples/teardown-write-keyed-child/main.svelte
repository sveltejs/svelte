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
			{#key user.id}
				<b {@attach () => console.log('child')}>{user.id}</b>
			{/key}
		</div>
	{/if}
</output>
