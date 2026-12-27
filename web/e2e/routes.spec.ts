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
	const pdf = await request.get('/buku-pedoman-market-labs.pdf');
	expect(pdf.ok()).toBeTruthy();
	expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
});
