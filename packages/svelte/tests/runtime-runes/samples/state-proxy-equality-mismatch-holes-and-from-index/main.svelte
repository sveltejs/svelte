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

	// NaN converts to zero, but the receiver's negative length converts to zero
	// too. Its property at index 0 is outside that empty search range.
	const empty_array_like = $state({ 0: raw, length: -1 });
	const last_index_of_negative_length_nan = Array.prototype.lastIndexOf.call(
		empty_array_like,
		raw,
		NaN
	);

	// `lastIndexOf` searches from the end only when its bound is omitted. An
	// explicit `undefined` converts to 0, so a proxy at index 1 is outside the
	// search and must not warn.
	const raw_tail = { id: 1 };
	let items_with_tail = $state([{ id: 0 }, raw_tail]);
	const last_index_of_explicit_undefined = items_with_tail.lastIndexOf(raw_tail, undefined);

	// Non-object receivers and primitive items cannot be $state proxies.
	const index_of_function_receiver = Array.prototype.indexOf.call(function (a, b) {}, undefined);
	const index_of_fractional_length = Array.prototype.indexOf.call(
		{ 0: 'x', 1: undefined, length: 1.5 },
		undefined
	);
</script>

<p>{includes_from_index} {index_of_hole} {last_index_of_hole} {includes_on_string} {last_index_of_out_of_range} {last_index_of_negative_length_nan} {index_of_function_receiver} {index_of_fractional_length} {last_index_of_explicit_undefined}</p>
