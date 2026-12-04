<style>
	/* ok */
	:local(.card .title) {
		color: red;
	}

	/* not ok */
	.card {
		:local(.title) {
			color: red;
		}
	}
</style>
