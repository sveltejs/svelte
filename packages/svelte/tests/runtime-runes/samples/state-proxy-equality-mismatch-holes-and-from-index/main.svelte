<script>
	// a hole reads as `undefined`, but it is not an element: searching from
	// an index that skips it must not look at it (core-js does this)
	const with_hole = [, 1];
	const includes_from_index = with_hole.includes(undefined, 1);
	const index_of_hole = with_hole.indexOf(undefined);
	const last_index_of_hole = [1, , 2].lastIndexOf(undefined);

	// a borrowed search method can run on a primitive, which has no holes
	const includes_on_string = Array.prototype.includes.call('abc', 'z');

	// a `from_index` below `-length` visits no elements at all
	const raw = { a: 1 };
	let items = $state([raw]);
	const last_index_of_out_of_range = items.lastIndexOf(raw, -5);
</script>

<p>{includes_from_index} {index_of_hole} {last_index_of_hole} {includes_on_string} {last_index_of_out_of_range}</p>
