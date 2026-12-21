import { expect, test } from '@playwright/test';

test('rute tak dikenal menampilkan halaman tidak ditemukan', async ({ page }) => {
	const balasan = await page.goto('/backtest');

	// Fallback SPA tetap membalas 200; status 404 hidup di sisi klien.
	expect(balasan?.status()).toBe(200);
	await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Kembali ke beranda' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Kembali', exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Ganti ke tema/ }).first()).toBeVisible();
});
