<script lang="ts">
	const obj = {
		n: 1,
		read() {
			return this?.n ?? 0;
		}
	};
</script>

<output>{$state.deep(obj.read)()} {$state.deep(obj.read)`tag`}</output>
