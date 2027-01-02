<script lang="ts">
	let show = $state(false);
	const done = Promise.withResolvers<void>();
	const user = await Promise.resolve('Ada');

	function load(name: string) {
		return done.promise.then(() => `Hello ${name}`);
	}
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => done.resolve()}>finish</button>
<output>{$effect.pending()}</output>

{#if show}
	{const request = load(user)}
	<p>{await request}</p>
{/if}
