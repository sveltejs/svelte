/** @import { Expression, Identifier, Pattern, Statement, ExpressionStatement, VariableDeclaration } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import { extract_identifiers, has_await_expression } from '../../../../utils/ast.js';
import * as b from '#compiler/builders';
import { add_state_transformers } from './shared/declarations.js';
import { async_arrow } from '../../shared/transform-async.js';

/**
 * @param {AST.DeclarationTag} node
 * @param {ComponentContext} context
 */
export function DeclarationTag(node, context) {
	// register the transformers _before_ visiting the declaration, so that
	// later declarators can reference earlier ones (e.g. `{let a = $state(0), b = $derived(a * 2)}`)
	add_state_transformers(context);
	const declaration = /** @type {Statement | undefined} */ (context.visit(node.declaration));

	if (
		node.metadata.promises_id &&
		node.declaration.type === 'VariableDeclaration' &&
		declaration?.type === 'VariableDeclaration'
	) {
		const { ids, assignments } = build_async_declaration_parts(declaration);
		add_async_declaration(context, node.metadata, ids, assignments, declaration.kind);
	} else {
		context.state.consts.push(declaration ?? node.declaration);
	}
}

/**
 * @param {VariableDeclaration} declaration
 */
export function build_async_declaration_parts(declaration) {
	const ids = new Map();
	for (const declarator of declaration.declarations) {
		for (const id of extract_identifiers(declarator.id)) {
			ids.set(id.name, id);
		}
	}

	const assignments = declaration.declarations
		.filter((declarator) => declarator.init !== null)
		.map((declarator) =>
			b.stmt(
				b.assignment(
					'=',
					/** @type {Pattern} */ (declarator.id),
					/** @type {Expression} */ (declarator.init)
				)
			)
		);

	return { ids: [...ids.values()], assignments };
}

/**
 * @param {ComponentContext} context
 * @param {AST.ConstTag['metadata'] | AST.DeclarationTag['metadata']} metadata
 * @param {Identifier[]} ids
 * @param {ExpressionStatement[]} assignments
 * @param {VariableDeclaration['kind']} [kind]
 */
export function add_async_declaration(context, metadata, ids, assignments, kind = 'let') {
	const run = (context.state.async_consts ??= {
		id: /** @type {Identifier} */ (metadata.promises_id),
		thunks: [],
		awaits: [],
		waiting: true
	});

	for (const id of ids) {
		context.state.consts.push(kind === 'var' ? b.var(id.name) : b.let(id.name));
	}

	const blockers = [...metadata.expression.references]
		.map((dep) => dep.blocker)
		.filter((b) => b !== null && b.object !== context.state.async_consts?.id);

	// Even after an await, waiting for another declaration is not a new request.
	if (blockers.length > 0) {
		run.waiting = true;
		run.thunks.push(b.thunk(b.call('$.wait', b.array(blockers))));
	}

	// keep the number of thunks pushed in sync with analysis phase
	const has_await =
		metadata.expression.has_await ||
		assignments.some((assignment) => has_await_expression(assignment));
	if (has_await && run.waiting) {
		run.awaits.push(run.thunks.length);
		run.waiting = false;
	}

	// A synchronous assignment can store a promise without awaiting it.
	const body =
		has_await && assignments.length === 1 ? assignments[0].expression : b.block(assignments);
	run.thunks.push(has_await ? async_arrow(body) : b.thunk(body));
}

/**
 * @param {NonNullable<ComponentContext['state']['async_consts']>} run
 */
export function build_async_declarations(run) {
	const awaits =
		(run.awaits.length !== 1 || run.awaits[0] !== 0) &&
		b.array(run.awaits.map((i) => b.literal(i)));
	return b.var(run.id, b.call('$.run', b.array(run.thunks), awaits));
}
