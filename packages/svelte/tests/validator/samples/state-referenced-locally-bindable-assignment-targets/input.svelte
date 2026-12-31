<script>
	let { hour = $bindable(), minute = $bindable() } = $props();
	let target = {};

	[hour, minute] = '09:30'.split(':');
	({ h: hour, m: minute } = target);
	[hour, [minute]] = [[1], 2];
	({ a: { b: hour }, ...target } = target);
	({ ...hour } = target);
</script>

<p>{hour}:{minute}</p>
