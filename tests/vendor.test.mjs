/**
 * Tests of the copy tool (tools/vendor.mjs), in Node (20+):
 *
 *     node tests/vendor.test.mjs
 *
 * Copies the kit with and without `--no-uploads` and checks what each copy contains.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const tmp = await mkdtemp( path.join( os.tmpdir(), 'ww-vendor-' ) );

/**
 * Copies the kit and returns the content of the copy, by relative file name.
 *
 * @param {string}   name  Folder name.
 * @param {string[]} flags Extra arguments of the tool.
 * @return {Promise<Object<string, string>>}
 */
async function vendor( name, flags = [] ) {
	const target = path.join( tmp, name );
	execFileSync( process.execPath, [ path.join( root, 'tools', 'vendor.mjs' ), '--to', target, '--namespace', 'VendorTest\\Worker', '--text-domain', 'vendor-test', ...flags ], { stdio: 'pipe' } );

	const files = {};
	for ( const dir of [ 'php', 'js' ] ) {
		for ( const file of await readdir( path.join( target, dir ) ) ) {
			files[ `${ dir }/${ file }` ] = await readFile( path.join( target, dir, file ), 'utf8' );
		}
	}
	files.VERSION = await readFile( path.join( target, 'VERSION' ), 'utf8' );

	return files;
}

try {
	const full = await vendor( 'full' );
	const bare = await vendor( 'bare', [ '--no-uploads' ] );
	const all = ( files ) => Object.values( files ).join( '\n' );

	// Both copies: same files, scoped, without markers, without the salts of WordPress.
	assert.deepEqual( Object.keys( bare ).sort(), Object.keys( full ).sort(), 'both copies have the same files' );
	for ( const [ label, files ] of [ [ 'full', full ], [ 'no uploads', bare ] ] ) {
		assert.ok( ! all( files ).includes( '@uploads-' ), `${ label }: the markers are removed` );
		assert.ok( ! all( files ).includes( 'wp_salt' ), `${ label }: the salts of WordPress are not read` );
		assert.ok( files[ 'php/Kit.php' ].includes( 'namespace VendorTest\\Worker;' ), `${ label }: the namespace is the one of the plugin` );
		assert.ok( ! /, 'wasm-worker' \)/.test( all( files ) ), `${ label }: the text domain is the one of the plugin` );
	}

	// The complete copy keeps the uploads.
	assert.ok( full[ 'php/Rest.php' ].includes( "'/artifact'" ), 'full: artifact route' );
	assert.ok( full[ 'php/Queue.php' ].includes( 'function attach(' ), 'full: Queue::attach()' );
	assert.ok( full[ 'php/Storage.php' ].includes( 'function store(' ), 'full: Storage::store()' );
	assert.ok( full[ 'js/worker.js' ].includes( 'async upload(' ), 'full: upload() in the runners' );
	assert.ok( full[ 'php/Kit.php' ].includes( '$max_upload' ), 'full: upload settings documented' );

	// The copy without uploads has no upload code and writes no file.
	assert.ok( ! bare[ 'php/Rest.php' ].includes( 'artifact' ), 'no uploads: no artifact route nor callback' );
	assert.ok( ! bare[ 'php/Queue.php' ].includes( 'function attach(' ), 'no uploads: no Queue::attach()' );
	assert.ok( ! bare[ 'js/worker.js' ].includes( 'upload(' ), 'no uploads: no upload() in the runners' );
	assert.ok( ! bare[ 'php/Kit.php' ].includes( '$max_upload' ), 'no uploads: upload settings not documented' );
	for ( const call of [ 'copy(', 'rename(', 'file_put_contents(', 'wp_mkdir_p(', 'move_uploaded_file(' ] ) {
		assert.ok( ! Object.entries( bare ).some( ( [ file, source ] ) => file.startsWith( 'php/' ) && source.includes( call ) ), `no uploads: no ${ call }) in the PHP files` );
	}
	assert.ok( bare[ 'php/Storage.php' ].includes( 'namespace VendorTest\\Worker;' ), 'no uploads: the Storage stub is scoped' );
	assert.ok( bare.VERSION.includes( '(no uploads)' ) && ! full.VERSION.includes( '(no uploads)' ), 'the VERSION file tells the copies apart' );

	console.log( 'Vendor tool: all checks passed.' );
} finally {
	await rm( tmp, { recursive: true, force: true } );
}
