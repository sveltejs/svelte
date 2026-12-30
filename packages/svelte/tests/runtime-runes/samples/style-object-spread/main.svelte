<script>
	let spread_obj = { style: { color: 'red' } };
	let spread_empty = { style: '' };
	let spread_arr = { style: ['color: green', { margin: '2px' }] };
</script>

<div id="spread-object" {...spread_obj}>a</div>
<div id="spread-empty" {...spread_empty}>b</div>
<div id="spread-array" {...spread_arr}>c</div>

<input id="deopt" defaultValue="foo" style={{ color: 'blue' }} />