<script lang="ts">
	let calls = 0;
	class Model {
		#_data = 2;
		#data = $derived.deep({ n: 1 });
		static nested(wrapper: { model: Model } | null) {
			return wrapper?.model.#data.n ?? 'empty';
		}
		static read(get: () => Model | null) {
			return get()?.#data.n ?? 'empty';
		}
	}
	const a = Model.read(() => (++calls, null));
	const b = Model.read(() => (++calls, new Model()));
</script>

<output>{a} {b} {calls} {Model.nested(null)}</output>
