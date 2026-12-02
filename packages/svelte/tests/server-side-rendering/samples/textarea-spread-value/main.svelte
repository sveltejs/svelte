<script>
	const value = { value: 'a & b' };
	const defaultValue = { defaultValue: 'c & d' };
	const other = { rows: 3, value: 'e' };
	const nothing = { rows: 2 };
	const current = { value: 'current', defaultValue: 'default' };
	const fallback = { rows: 4 };
	const newline = { value: '\nleading' };
	const crlf = { value: '\r\nleading' };
	const empty = { value: '' };
	const nullish = { value: null, defaultValue: 'kept' };

	let bound = $state('bound');
</script>

<textarea {...value}></textarea>
<textarea {...defaultValue}></textarea>
<textarea {...other}></textarea>
<textarea {...nothing}>fallback</textarea>
<textarea {...current}></textarea>
<textarea value="explicit" {...fallback}></textarea>
<textarea bind:value={bound} {...fallback}></textarea>
<textarea {...newline}></textarea>
<textarea {...crlf}></textarea>
<textarea {...empty}>fallback</textarea>
<textarea {...nullish}></textarea>
