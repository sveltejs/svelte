<script lang="ts">
	class Draft {
		data = $derived.deep(source);
		#data = $derived.deep(source);

		get n() {
			return this.#data.n;
		}
	}

	const draft = new Draft();
	const source = $derived({ n: 1 });
</script>

<output>{draft.data.n} {draft.n}</output>
