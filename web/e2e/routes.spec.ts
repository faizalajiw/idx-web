import { expect, test } from '@playwright/test';

import { RUTE } from './rute';

/**
 * Setiap rute harus tampil, bukan layar kosong.
 *
 * `h1` ATAU `ErrorState` (`role="alert"`). Rute yang isinya bergantung API
 * mengembalikan ErrorState lebih dulu ketika backend mati - persis seperti app
 * Next (`app/jejak-sinyal/page.tsx` juga `return <ErrorState/>` sebelum
 * `<h1>`), jadi menuntut `h1` selalu ada berarti tes gagal di mesin tanpa
 * backend (CI). Yang dijaga tetap sama: tidak ada halaman kosong tanpa judul
 * maupun status.
 */
for (const rute of RUTE) {
	test(`${rute} balas 200 dan tampil`, async ({ page }) => {
		const balasan = await page.goto(rute);

		expect(balasan?.status(), `status ${rute}`).toBe(200);
		await expect(page.locator('h1').or(page.getByRole('alert')).first()).toBeVisible();
	});
}

test('Academy mencari bab dan menyediakan PDF', async ({ page, request }) => {
	await page.goto('/academy');
	const nav = page.getByRole('navigation', { name: 'Daftar bab' });
	const search = nav.getByRole('searchbox', { name: 'Cari topik' });
	await search.fill('qwerty');
	await expect(nav.getByRole('status')).toHaveText('Topik tidak ditemukan.');
	await search.fill('Fibonacci');
	await nav.getByRole('link', { name: 'Fibonacci Retracement', exact: true }).click();
	await expect(page).toHaveURL(/\/academy#fibonacci$/);
	await expect(page.locator('#fibonacci').getByRole('heading', { level: 2 })).toBeInViewport();
	const desktop = (page.viewportSize()?.width ?? 0) >= 1100;
	const academy = page.locator('.academy');
	await expect.poll(() => academy.evaluate((card) => card.scrollTop)).toBeGreaterThan(0);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	if (desktop) {
		const [card, sidebar] = await Promise.all([
			academy.boundingBox(),
			page.getByRole('complementary', { name: 'Ringkasan pasar' }).boundingBox()
		]);
		expect(card).not.toBeNull();
		expect(sidebar).not.toBeNull();
		expect(Math.abs(card!.y - sidebar!.y)).toBeLessThanOrEqual(1);
		expect(Math.abs(card!.y + card!.height - sidebar!.y - sidebar!.height)).toBeLessThanOrEqual(1);
	}
	const pdf = await request.get('/buku-pedoman-market-labs.pdf');
	expect(pdf.ok()).toBeTruthy();
	expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('Fundamental menampilkan laporan kumulatif dan sumber tiap periode', async ({ page }) => {
	const filing = {
		id: 1,
		period_start: '2025-01-01',
		period_end: '2025-12-31',
		period_kind: 'annual',
		scope: 'consolidated',
		currency: 'IDR',
		audit_status: 'audited',
		published_at: '2026-01-27T16:59:59.999999Z',
		publication_precision: 'date',
		source: 'issuer',
		source_url: 'https://example.com/annual.pdf',
		facts: { total_assets: '1000000000000', net_income_attributable_to_parent: '50000000000' }
	};
	await page.route('**/api/stocks/BBCA/fundamentals', (route) =>
		route.fulfill({
			headers: { 'Access-Control-Allow-Origin': '*' },
			json: {
				code: 'BBCA',
				filings: [
					{
						...filing,
						id: 2,
						period_start: '2026-01-01',
						period_end: '2026-09-30',
						period_kind: '9m',
						audit_status: 'unaudited',
						published_at: '2026-10-27T16:59:59.999999Z',
						source_url: 'https://example.com/q3.pdf'
					},
					filing
				]
			}
		})
	);
	await page.goto('/fundamental/BBCA');
	await expect(page.getByRole('heading', { name: 'Fundamental BBCA' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Buka laporan 2025' })).toHaveAttribute(
		'href',
		filing.source_url
	);
	await page.getByRole('button', { name: 'Kuartalan', exact: true }).click();
	await expect(page.getByRole('columnheader', { name: /Q3 2026.*9 bulan/ })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Buka laporan Q4 2025' })).toHaveAttribute(
		'href',
		filing.source_url
	);
	await expect(page.getByText('27 Jan 2026', { exact: true })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Laporan terbaru' })).toContainText(
		'1,00 triliun IDR'
	);
	await expect(page.getByRole('table')).toContainText('50,00 miliar IDR');
	await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
	const header = await page.locator('.ml-header').boundingBox();
	const tape = await page.locator('.ml-tape').boundingBox();
	expect(header?.y).toBe(0);
	expect(tape?.y).toBe(header?.height);
});
