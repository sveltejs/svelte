<script>
	const with_hole = [, 1];
	const includes_from_index = with_hole.includes(undefined, 1);
	const index_of_hole = with_hole.indexOf(undefined);
	const last_index_of_hole = [1, , 2].lastIndexOf(undefined);
</script>

<p>{includes_from_index} {index_of_hole} {last_index_of_hole}</p>
