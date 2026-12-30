import { DEV } from 'esm-env';
import { hash } from '../../../utils.js';
import { EMPTY_COMMENT } from '../hydration.js';

// matches everything that is parsed as a comment without data, such as `<!---->` or `<!>`
const regex_empty_comment = /<!(--(-|--!?)?)?>/;

/**
 * @param {string} value
 */
export function html(value) {
	var html = String(value ?? '');

	// when hydrating, the content ends at the next comment that is identical to the opening one,
	// so we can't use empty comments if the content contains any
	var marker = DEV || regex_empty_comment.test(html) ? `<!--${hash(html)}-->` : EMPTY_COMMENT;

	return marker + html + marker;
}
