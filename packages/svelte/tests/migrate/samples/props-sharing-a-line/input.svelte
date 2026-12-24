<script>
	export let first; let a = 1; // keep this comment
	let b = 2; export let second;
	export let third; let c = 3;
</script>

<button on:click={() => { a++; b++; c++; }}>{a}{b}{c}{first}{second}{third}</button>
