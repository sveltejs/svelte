<script lang="ts">
	let draft = $derived.deep(await Promise.resolve({ n: 1 }));
	draft = { n: 2 };
</script>

<output>{draft.n}</output>
