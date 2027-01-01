<script>
	let { progress = $bindable(0), items = $bindable([]), key = $bindable('value') } = $props();

	for (progress of [25, 50, 100]) {}
	for (progress in { a: 1, b: 2 }) {}
	for await (progress of [25, 50, 100]) {}
	for ({ value: progress } of [{ value: 75 }]) {}
	for ([progress] of [[80]]) {}
	for ({ ...progress } of [{ value: 90 }]) {}

	for (const item of items) {
		console.log(item);
	}
	for ({ [key]: progress } of [{ value: 10 }]) {}
	for ({ value: progress = key } of [{}]) {}
</script>

<progress value={progress} max="100"></progress>
