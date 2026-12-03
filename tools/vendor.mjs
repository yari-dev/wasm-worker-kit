#!/usr/bin/env node
/**
 * Copies the kit into a host plugin, under the host plugin's own PHP namespace and text domain.
 *
 *     node tools/vendor.mjs --to ../my-plugin/lib/wasm-worker --namespace "MyPlugin\Worker" --text-domain my-plugin
 *
 * Two plugins bundling different kit versions then never share a class name, and the kit's messages are
 * translated with the plugin (default text domain: `wasm-worker`). Run it again to update.
 *
 * With `--no-uploads` the copy has no file uploads at all: no `artifact` route, no staging folder, no
 * `upload()` in the runners. For plugins whose results are JSON only, and which must not ship code that
 * writes uploaded files (the WordPress.org plugin review asks for that). The code between the
 * `@uploads-begin` and `@uploads-end` markers of the sources is left out, and `Storage` is replaced by
 * `tools/Storage.no-uploads.php`.
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const { values: args } = parseArgs( {
	options: {
		to: { type: 'string' },
		namespace: { type: 'string' },
		'text-domain': { type: 'string', default: 'wasm-worker' },
		'no-uploads': { type: 'boolean', default: false },
	},
} );

const target = args.to && path.resolve( args.to );
const namespace = ( args.namespace || '' ).replace( /^\\+|\\+$/g, '' );
const domain = args[ 'text-domain' ];
const uploads = ! args[ 'no-uploads' ];

if ( ! target || ! /^[A-Za-z_][A-Za-z0-9_]*(\\[A-Za-z_][A-Za-z0-9_]*)*$/.test( namespace ) || 'WasmWorker' === namespace ) {
	console.error( 'Usage: node tools/vendor.mjs --to <folder> --namespace "MyPlugin\\Worker" [--text-domain my-plugin] [--no-uploads]' );
	console.error( 'The namespace must be a valid PHP namespace of your plugin (not "WasmWorker").' );
	process.exit( 1 );
}

if ( ! /^[a-z0-9-]+$/.test( domain ) ) {
	console.error( 'The text domain may only contain lowercase letters, digits and hyphens.' );
	process.exit( 1 );
}

const { version } = JSON.parse( await readFile( path.join( root, 'package.json' ), 'utf8' ) );

// Only a previous copy of the kit (or an empty folder) is replaced, never a folder with other files.
const existing = await readdir( target ).catch( () => [] );
if ( existing.length && ! ( await readFile( path.join( target, 'VERSION' ), 'utf8' ).catch( () => '' ) ).startsWith( 'wasm-worker-kit ' ) ) {
	console.error( `${ target } is not empty and is not a copy of the kit: choose an empty or new folder.` );
	process.exit( 1 );
}

/**
 * Removes the marker lines, and with `--no-uploads` the upload code between them.
 *
 * @param {string} source File content.
 * @param {string} file   File name, for the error messages.
 * @return {string}
 */
function withoutMarkers( source, file ) {
	const lines = [];
	let inside = false;

	for ( const line of source.split( '\n' ) ) {
		if ( line.includes( '@uploads-begin' ) || line.includes( '@uploads-end' ) ) {
			const begin = line.includes( '@uploads-begin' );
			if ( begin === inside ) {
				throw new Error( `${ file }: unbalanced @uploads markers` );
			}
			inside = begin;

			// The blank line after a removed block goes with it.
			if ( ! begin && ! uploads ) {
				lines.push( null );
			}
			continue;
		}

		if ( inside && ! uploads ) {
			continue;
		}

		if ( null === lines[ lines.length - 1 ] ) {
			lines.pop();
			if ( '' === line.trim() ) {
				continue;
			}
		}

		lines.push( line );
	}

	if ( inside ) {
		throw new Error( `${ file }: unbalanced @uploads markers` );
	}

	return lines.filter( ( line ) => null !== line ).join( '\n' );
}

/**
 * Puts a PHP source under the namespace and text domain of the host plugin.
 *
 * @param {string} source File content.
 * @param {string} file   File name, for the error messages.
 * @return {string}
 */
function scoped( source, file ) {
	const result = source
		.replace( /^namespace WasmWorker;/m, `namespace ${ namespace };` )
		.replace( /@package WasmWorker/g, `@package ${ namespace }` )
		.replace( /, 'wasm-worker' \)/g, `, '${ domain }' )` );

	if ( result === source && /namespace /.test( source ) ) {
		throw new Error( `${ file }: namespace not found` );
	}

	return result;
}

await rm( target, { recursive: true, force: true } );
await mkdir( path.join( target, 'php' ), { recursive: true } );
await mkdir( path.join( target, 'js' ), { recursive: true } );

for ( const file of await readdir( path.join( root, 'src', 'php' ) ) ) {
	const from = ! uploads && 'Storage.php' === file ? path.join( root, 'tools', 'Storage.no-uploads.php' ) : path.join( root, 'src', 'php', file );
	const source = await readFile( from, 'utf8' );
	await writeFile( path.join( target, 'php', file ), scoped( withoutMarkers( source, file ), file ) );
}

for ( const file of await readdir( path.join( root, 'src', 'js' ) ) ) {
	const source = await readFile( path.join( root, 'src', 'js', file ), 'utf8' );
	await writeFile( path.join( target, 'js', file ), withoutMarkers( source, file ) );
}

await writeFile(
	path.join( target, 'VERSION' ),
	`wasm-worker-kit ${ version }${ uploads ? '' : ' (no uploads)' }\nnamespace ${ namespace }\ntext domain ${ domain }\nGenerated by tools/vendor.mjs${ uploads ? '' : ' --no-uploads' }, do not edit: update the kit and run the tool again.\n`
);

console.log( `WASM worker kit ${ version } copied to ${ target } (namespace ${ namespace }, text domain ${ domain }${ uploads ? '' : ', no uploads' }).` );
