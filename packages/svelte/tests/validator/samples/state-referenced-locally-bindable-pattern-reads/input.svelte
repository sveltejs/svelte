<script>
	let { hour = $bindable(), color = $bindable('red') } = $props();
	let source = {};
	let plain = $state('');

	let { plain: local = color } = source;
	[hour = color] = [];
	({ [color]: hour } = source);
	({ [hour]: plain } = source);
</script>

<p>{plain}</p>
