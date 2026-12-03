<?php
/**
 * Files of the units, in a copy of the kit made with `--no-uploads`.
 *
 * @package WasmWorker
 */

namespace WasmWorker;

defined( 'ABSPATH' ) || exit;

/**
 * This copy of the kit does not accept files from the browser workers: the results of the units are JSON
 * only, stored in the database. Nothing is written to the file system and there is no upload route. The
 * class keeps the queue the same as in the complete kit.
 */
final class Storage {
	/**
	 * @param mixed ...$unused The settings of the staging folder, which this copy does not have.
	 */
	public function __construct( ...$unused ) {} // phpcs:ignore VariableAnalysis.CodeAnalysis.VariableAnalysis.UnusedVariable

	/** Describes the storage, for a host plugin's settings or health screen. */
	public function status(): array {
		return array(
			'path'             => '',
			'public'           => false,
			'private_required' => false,
			'ok'               => true,
		);
	}

	/** Nothing to delete: no file is stored. */
	public function delete( string $path ) {} // phpcs:ignore VariableAnalysis.CodeAnalysis.VariableAnalysis.UnusedVariable

	/** Nothing to delete: no file is stored. */
	public function delete_job( int $job_id ) {} // phpcs:ignore VariableAnalysis.CodeAnalysis.VariableAnalysis.UnusedVariable

	/** Nothing to delete: no file is stored. */
	public function delete_all() {}
}
