<p>
	<svelte:boundary>
		<dialog open>Info</dialog>
		{#snippet pending()}Loading{/snippet}
	</svelte:boundary>
	<svelte:boundary><dialog>Info</dialog></svelte:boundary>
	<svelte:boundary pending={maybe}><span><dialog>Info</dialog></span></svelte:boundary>
</p>

{#snippet loading()}Loading{/snippet}
<p><svelte:boundary pending={loading}><span><dialog>Info</dialog></span></svelte:boundary></p>

<svelte:boundary>
	{#snippet pending()}<p>{#if foo}<dialog>Info</dialog>{/if}</p>{/snippet}
	{#snippet content()}<p>{#if foo}<dialog>Info</dialog>{/if}</p>{/snippet}
	{@render content()}
</svelte:boundary>
