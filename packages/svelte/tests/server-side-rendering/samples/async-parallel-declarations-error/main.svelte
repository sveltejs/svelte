{#if await new Promise((resolve) => setTimeout(() => resolve(true), 0))}
	<div>
		{const a = await Promise.reject(new Error('oops'))}
		{const b = await Promise.resolve(2)}
		{b}
	</div>
{/if}
