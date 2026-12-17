import type { Scope } from '../scope.js';
import type { ComponentAnalysis, ReactiveStatement } from '../types.js';
import type { AST, StateField, ValidatedCompileOptions } from '#compiler';
import type { ExpressionMetadata } from '../nodes.js';
import type { AssignmentExpression, Identifier, UpdateExpression } from 'estree';

export interface AnalysisState {
	scope: Scope;
	scopes: Map<AST.SvelteNode, Scope>;
	analysis: ComponentAnalysis;
	options: ValidatedCompileOptions;
	ast_type: 'instance' | 'template' | 'module';
	fragment: AST.Fragment | null;
	/**
	 * Tag name of the parent element. `null` if the parent is `svelte:element`, `#snippet`, a component or the root.
	 * Parent doesn't necessarily mean direct path predecessor because there could be `#each`, `#if` etc in-between.
	 */
	parent_element: string | null;
	/** True if inside DeclarationTag */
	in_declaration_tag: boolean;
	/**
	 * The `function_depth` of the current DeclarationTag's declaration, or `-1` if not inside one.
	 * Reads at exactly this depth are evaluated once when the fragment is created
	 */
	declaration_tag_function_depth: number;
	has_props_rune: boolean;
	/** Which slots the current parent component has */
	component_slots: Set<string>;
	/** Information about the current expression/directive/block value */
	expression: ExpressionMetadata | null;

	/** Used to analyze class state */
	state_fields: Map<string, StateField>;

	function_depth: number;

	// legacy stuff
	legacy?: {
		rendered_functions: Set<AST.SvelteNode>;
		each_assignment?: AssignmentExpression | UpdateExpression | AST.BindDirective;
	};
	reactive_statement: null | ReactiveStatement;

	/** Collected info about async `{@const }`/`{let/const ...}` declarations */
	async_consts?: {
		id: Identifier;
		/** How many `$.run(...)` entries are already allocated in this scope */
		declaration_count: number;
	};
}

export type Context<State extends AnalysisState = AnalysisState> = import('zimmerframe').Context<
	AST.SvelteNode,
	State
>;

export type Visitors<State extends AnalysisState = AnalysisState> = import('zimmerframe').Visitors<
	AST.SvelteNode,
	State
>;
