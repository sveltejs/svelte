/** @import { Program, VariableDeclaration } from 'estree' */

/**
 * Insert temporary bindings for computed keys before the class that uses them.
 * @param {Program['body']} body
 */
export function insert_field_declarations(body) {
	let result = body;
	for (let i = body.length - 1; i >= 0; i--) {
		const statement = body[i];
		const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
		if (node?.type !== 'ClassDeclaration') continue;

		const declarations =
			/** @type {{ metadata?: { computed_field_declarations?: VariableDeclaration[] } }} */ (node)
				.metadata?.computed_field_declarations;
		if (declarations) {
			if (result === body) result = body.slice();
			result.splice(i, 0, ...declarations);
		}
	}
	return result;
}
