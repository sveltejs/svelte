<script lang="ts">
	class Draft {
		#data = $derived.deep({ n: 0 });

		#version = $derived.deep(0);

		static reset(draft: Draft) {
			draft.#data = { n: 1 };
			const other = $derived(draft);
			other.#version = other.#data.n;
			const drafts = [other];
			drafts.pop()!.#version += 1;
			return ++other.#version;
		}

		get data() {
			return this.#data;
		}
	}

	const draft = new Draft();
	const version = Draft.reset(draft);
</script>

<output>{draft.data.n} {version}</output>
