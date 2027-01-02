<script>
	const items = Object.assign(() => {}, {
		*[Symbol.iterator]() {
			yield 'iterated';
		}
	});
</script>

{#each items as item}
	<p>{item}</p>
{:else}
	<p>empty</p>
{/each}
