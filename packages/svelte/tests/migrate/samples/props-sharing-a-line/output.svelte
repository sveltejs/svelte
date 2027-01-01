<script>
	let a = $state(1); // keep this comment
	let b = $state(2);
	let { first, second, third } = $props();
	let c = $state(3);
</script>

<button onclick={() => { a++; b++; c++; }}>{a}{b}{c}{first}{second}{third}</button>
