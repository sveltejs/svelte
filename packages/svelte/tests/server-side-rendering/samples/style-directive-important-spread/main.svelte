<script>
	let { ...rest } = $props();
</script>

<p style:color|important="red">without spread</p>
<p {...rest} style:color|important="red">with spread</p>
<p {...rest} style:color="red" style:background|important="blue">mixed</p>
<select><option style:color|important="green">option</option></select>
