<script lang="ts">
	export let key = 'fruit';
	const groups = { fruit: { apple: false, pear: true } };
	let first;
	let form = { category: 'fruit', selected: '' };

	$: options = groups[key];
	$: {
		let key;
		for (key in options) if (options[key]) break;
		first = key;
	}

	$: choices = Object.keys(groups[form.category]);
	$: for (form.selected of choices) break;
</script>

<output>{first} {form.selected}</output>
