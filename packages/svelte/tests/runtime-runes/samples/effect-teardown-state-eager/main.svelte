<script lang="ts">
	let count = $state(0);
	let double = $derived(count * 2);
	let object = $state<Record<string, number>>({ a: 0 });

	$effect(() => {
		console.log(`value in effect: ${count}`);

		return () => {
			// changing `count` from 1 to 2 causes the effect
			// to re-run, but inside here `count` is still `1`
			console.log(`value in teardown: ${count}`);
			console.log(`latest value: ${$state.eager(count)}`);
			console.log(`latest derived: ${$state.eager(double)}`);

			console.log({
				keys: Object.keys(object),
				eager_keys: $state.eager(Object.keys(object)),
				eager_own_keys: $state.eager(Reflect.ownKeys(object)),
				eager_entries: $state.eager(Object.entries(object)),
				eager_spread: $state.eager({ ...object }),
				eager_json: $state.eager(JSON.stringify(object)),
				keys_after: Object.keys(object)
			});
		};
	});

	function update() {
		if ('a' in object) {
			delete object.a;
			object.b = 1;
		} else {
			delete object.b;
			object.a = 2;
		}

		count += 1;
	}
</script>

<button onclick={update}>{count}</button>
