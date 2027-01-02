<script>
	import { run } from 'svelte/legacy';

	let a = 1;
	let b = 2;
	let x = $state();
	let y = $state();
	run(() => {
		x = a, y = b;
	});
	run(() => {
		x = a, console.log(a);
	});
</script>

<p>{x} {y}</p>
