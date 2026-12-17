<script lang="ts">
	let a = $derived.deep({ n: 1 });
	let b = $derived.deep({ n: 2 });
	a = null;
	b = undefined;
</script>

<output>{a === null} {b === undefined}</output>
