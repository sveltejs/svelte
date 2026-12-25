<script lang="ts">
	class Draft {
		data = $derived(source);
		#data = $derived(source);
		get_value = $derived(later());

		get n() {
			return this.#data.n;
		}
	}

	const draft = new Draft();
	const later = () => 1;
	const source = $derived({ n: 1 });
</script>

<output>{draft.data.n} {draft.n} {draft.get_value}</output>
