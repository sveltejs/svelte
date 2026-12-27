<script lang="ts">
	let text = $state('x'.repeat(65_535) + 'e\u0301');
</script>

<output>{text}</output>
<button onclick={() => (text = 'ok')}>Update</button>
