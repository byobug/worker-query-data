<script lang="ts">
	import { browser } from '$app/environment';
	import { Kysely } from 'kysely';
	import { WaSqliteWorkerDialect } from 'kysely-wasqlite-worker';

	type ReproDatabase = {
		items: {
			id: number;
			label: string;
		};
	};

	let running = $state(false);
	let result = $state<'idle' | 'passed' | 'failed'>('idle');
	let databaseName = $state('');
	let closeError = $state('');
	let logLines = $state<string[]>([
		'Ready. Click "Run reproduction" and open the browser console.'
	]);

	function log(message: string) {
		logLines = [...logLines, message];
		console.info(`[worker-query-data-repro] ${message}`);
	}

	function formatError(error: unknown): string {
		if (error instanceof Error) {
			return `${error.name}: ${error.message}`;
		}

		return String(error);
	}

	async function runReproduction() {
		if (!browser || running) {
			return;
		}

		running = true;
		result = 'idle';
		closeError = '';
		logLines = [];
		databaseName = `worker_query_data_${crypto.randomUUID().replaceAll('-', '')}.db`;

		log(`opening ${databaseName}`);
		const db = new Kysely<ReproDatabase>({
			dialect: new WaSqliteWorkerDialect({
				fileName: databaseName,
				preferOPFS: true
			})
		});

		try {
			log('creating table through normal Kysely execute()');
			await db.schema
				.createTable('items')
				.addColumn('id', 'integer', (column) => column.primaryKey())
				.addColumn('label', 'text', (column) => column.notNull())
				.execute();

			log('inserting row through normal Kysely execute()');
			await db.insertInto('items').values({ id: 1, label: 'first' }).execute();

			log('selecting row through normal Kysely execute()');
			const rows = await db.selectFrom('items').selectAll().execute();
			log(`selected ${rows.length} row(s)`);

			log('destroying Kysely database');
			await db.destroy();
			result = 'passed';
			log('db.destroy() succeeded');
		} catch (error) {
			result = 'failed';
			closeError = formatError(error);
			console.error('[worker-query-data-repro] reproduction failed', error);
			log(`failed: ${closeError}`);
		} finally {
			running = false;
		}
	}
</script>

<svelte:head>
	<title>kysely-wasqlite-worker queryData repro</title>
</svelte:head>

<main>
	<section>
		<h1>kysely-wasqlite-worker queryData close repro</h1>
		<p>
			This page runs normal Kysely <code>execute()</code> queries against
			<code>kysely-wasqlite-worker</code>, then calls <code>db.destroy()</code>.
		</p>

		<button type="button" disabled={running || !browser} onclick={runReproduction}>
			{running ? 'Running...' : 'Run reproduction'}
		</button>

		{#if databaseName}
			<p><strong>Database:</strong> <code>{databaseName}</code></p>
		{/if}

		{#if result === 'passed'}
			<p class="ok">db.destroy() succeeded. The bug did not reproduce in this run.</p>
		{:else if result === 'failed'}
			<p class="error">Reproduction failed: <code>{closeError}</code></p>
		{/if}
	</section>

	<section>
		<h2>Run log</h2>
		<ol>
			{#each logLines as line, index (index)}
				<li>{line}</li>
			{/each}
		</ol>
	</section>
</main>

<style>
	main {
		box-sizing: border-box;
		max-width: 760px;
		margin: 0 auto;
		padding: 48px 24px;
		font-family:
			Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI',
			sans-serif;
		line-height: 1.5;
		color: #111827;
	}

	section + section {
		margin-top: 32px;
	}

	h1,
	h2,
	p {
		margin: 0;
	}

	h1 {
		font-size: 28px;
		line-height: 1.2;
	}

	h2 {
		font-size: 18px;
	}

	p {
		margin-top: 16px;
	}

	button {
		margin-top: 24px;
		border: 1px solid #111827;
		border-radius: 6px;
		background: #111827;
		color: white;
		padding: 10px 14px;
		font: inherit;
		cursor: pointer;
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}

	code {
		border-radius: 4px;
		background: #f3f4f6;
		padding: 2px 4px;
	}

	ol {
		margin: 12px 0 0;
		padding-left: 24px;
	}

	li + li {
		margin-top: 4px;
	}

	.ok {
		color: #047857;
	}

	.error {
		color: #b91c1c;
	}
</style>
