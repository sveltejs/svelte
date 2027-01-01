<script>
	let rate = $state(1);
	let seen = $state(1);
</script>

<audio bind:playbackRate={rate} onratechange={() => (seen = rate)}></audio>
<p>{rate} {seen}</p>
