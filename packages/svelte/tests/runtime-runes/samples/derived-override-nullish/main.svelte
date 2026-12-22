<script lang="ts">
	let a = $derived({ n: 1 });
	let b = $derived({ n: 2 });
	a = null;
	b = undefined;
</script>

<output>{a === null} {b === undefined}</output>
