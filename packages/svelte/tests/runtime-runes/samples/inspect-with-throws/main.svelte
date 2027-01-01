<script lang="ts">
	let count = $state(0);

	$inspect(count).with((type) => {
		if (type === 'update') throw new Error('oops');
	});

	$inspect(count).with((type, value) => console.log(type, value));

	function increment() {
		try {
			count += 1;
		} catch {
			console.log('caught');
		}
	}
</script>

<button onclick={increment}>increment</button>
