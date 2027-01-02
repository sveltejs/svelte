<script lang="ts">
	const attrs = { name: 'spread' };
</script>

<dialog>
	<button>Cancel</button>
	<input autofocus="" />
</dialog>

<dialog>
	<button>Cancel</button>
	<input {...attrs} autofocus="" />
</dialog>
