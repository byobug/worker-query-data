import { expect, test } from '@playwright/test';

test('normal execute queries leave db.destroy blocked by unfinalized statements', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Run reproduction' }).click();

	await expect(page.getByText(/Reproduction failed:|db\.destroy\(\) succeeded/)).toBeVisible({
		timeout: 10_000
	});

	const runLog = await page.locator('ol').innerText();
	const pageText = await page.locator('body').innerText();

	expect(runLog, 'reproduction must reach db.destroy()').toContain('destroying Kysely database');
	expect(pageText).toContain(
		'unable to close due to unfinalized statements or unfinished backups'
	);
});
