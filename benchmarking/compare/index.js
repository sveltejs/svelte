import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync, fork, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { safe } from '../utils.js';
import { generate_report } from './generate-report.js';

// if (execSync('git status --porcelain').toString().trim()) {
// 	console.error('Working directory is not clean');
// 	process.exit(1);
// }

const filename = fileURLToPath(import.meta.url);
const runner = path.resolve(filename, '../runner.js');
const outdir = path.resolve(filename, '../.results');

fs.mkdirSync(outdir, { recursive: true });

const requested_branches = [];

let PROFILE_DIR = path.resolve(filename, '../.profiles');
fs.mkdirSync(PROFILE_DIR, { recursive: true });

for (const arg of process.argv.slice(2)) {
	if (arg.startsWith('--')) continue;
	if (arg === filename) continue;

	requested_branches.push(arg);
}

const original_ref = resolve_ref(
	execSync('git symbolic-ref --short -q HEAD || git rev-parse --short HEAD').toString().trim()
);

if (requested_branches.length === 0) {
	requested_branches.push(original_ref);
}

if (
	requested_branches.length === 1 &&
	!requested_branches.includes('main') &&
	!fs.existsSync(`${outdir}/main.json`)
) {
	requested_branches.push('main');
}

/** @param {string} ref */
function is_commit(ref) {
	return (
		spawnSync('git', ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]).status === 0
	);
}

/** @param {string[]} args */
function git_output(...args) {
	return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

/** @param {string} ref */
function can_guess_branch(ref) {
	// Checkout can create a tracking branch if it can choose a single remote.
	const guess = git_output('config', '--bool', '--default=true', '--get', 'checkout.guess');
	if (guess !== 'true') return false;

	const remotes = git_output('remote').split('\n').filter(Boolean);
	const matches = remotes.filter((remote) => is_commit(`refs/remotes/${remote}/${ref}`));
	if (matches.length < 2) return matches.length === 1;

	const preferred = git_output('config', '--default=', '--get', 'checkout.defaultRemote');
	return matches.includes(preferred);
}

/** @param {string} ref */
function resolve_ref(ref) {
	if (ref.startsWith('-')) throw new Error(`Invalid Git reference: ${ref}`);
	if (is_commit(ref)) return ref;

	const parts = ref.split('...');
	if (parts.length === 2) {
		// Checkout accepts A...B only for a unique merge base. Resolve HEAD before switching branches.
		const [left, right] = parts;
		const result = spawnSync('git', ['merge-base', '--all', '--', left || 'HEAD', right || 'HEAD']);
		const bases = result.stdout.toString().trim().split('\n');
		if (result.status === 0 && bases.length === 1) return bases[0];
	} else if (parts.length === 1 && can_guess_branch(ref)) {
		return ref;
	}

	throw new Error(`Invalid Git reference: ${ref}`);
}

const checkouts = requested_branches.map((branch) => ({ branch, ref: resolve_ref(branch) }));

process.on('exit', () => {
	execFileSync('git', ['checkout', original_ref, '--']);
});

for (const { branch, ref } of checkouts) {
	console.group(`Benchmarking ${branch}`);
	execFileSync('git', ['checkout', ref, '--']);

	const branch_profile_dir = `${PROFILE_DIR}/${safe(branch)}`;
	if (fs.existsSync(branch_profile_dir))
		fs.rmSync(branch_profile_dir, { recursive: true, force: true });

	const branch_result_file = `${outdir}/${branch}.json`;
	if (fs.existsSync(branch_result_file)) fs.rmSync(branch_result_file, { force: true });

	await new Promise((fulfil, reject) => {
		const child = fork(runner, [], {
			env: {
				...process.env,
				BENCH_PROFILE_DIR: branch_profile_dir
			}
		});

		child.on('message', (results) => {
			fs.writeFileSync(`${outdir}/${branch}.json`, JSON.stringify(results, null, '  '));
			fulfil();
		});

		child.on('error', reject);
	});

	console.groupEnd();
}

if (PROFILE_DIR !== null) {
	console.log(`\nCPU profiles written to ${PROFILE_DIR}`);
}

generate_report(outdir, requested_branches);
