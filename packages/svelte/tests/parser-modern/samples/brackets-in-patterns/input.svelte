<script lang="ts"></script>

{#each items as { a /* } */, b = '}' }: { a: string; b?: '}' }, i (a)}
	{@const [c = /[\]}]/]: [RegExp?] = b}
	{c}
{/each}

{#await promise then { d = `}` }}
	{d}
{/await}

{#snippet e<T extends ')'>(f = ')', g: { [K in T]-?: K } = { ')': ')' } /* ) */)}
	{f}{g}
{/snippet}
