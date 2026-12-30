<script>
	let style = $state({ color: 'red' });
	let styles = $state(['color: red']);
</script>

<div id="obj" {style}>obj</div>
<div id="arr" style={styles}>arr</div>

<button
	id="update"
	onclick={() => {
		style.color = 'blue';
		styles.push('font-weight: bold');
	}}
>
	update
</button>