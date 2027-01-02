<script>
	import Counter from './counter.svelte';

	class Props {
		value = $state(0);
	}

	const props = new Props();
	let writes = $state(0);
	const proxy = new Proxy(props, {
		get(target, key) {
			return target[key];
		},
		set(target, key, value) {
			writes++;
			target[key] = value;
			return true;
		}
	});
</script>

<Counter {...proxy} />
<p>{props.value} ({writes})</p>
