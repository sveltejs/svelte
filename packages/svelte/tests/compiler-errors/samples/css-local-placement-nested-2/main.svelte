<style>
	/* ok */
	:local(.card .title) {
		color: red;
	}

	/* not ok */
	.card:is(:local(.title)) {
		color: red;
	}
</style>
