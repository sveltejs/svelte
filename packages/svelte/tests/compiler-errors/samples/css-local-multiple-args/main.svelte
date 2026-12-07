<style>
	/* ok */
	:local(.x) {
		color: red;
	}

	/* not ok */
	:local(.x, .y) {
		color: red;
	}
</style>
