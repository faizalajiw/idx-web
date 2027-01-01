const statuses: Record<string, string> = {
	awaiting_entry_data: 'Menunggu data harga masuk',
	invalid_entry: 'Harga masuk tidak valid',
	outside_entry: 'Di luar batas masuk',
	corporate_action: 'Dikecualikan karena aksi korporasi',
	filled_waiting_for_sessions: 'Masuk, masih dipantau',
	missing_stock_bar: 'Data harga tidak lengkap',
	stop: 'Stop tercapai',
	target: 'Target tercapai',
	horizon: 'Berakhir setelah 10 sesi'
};

export const pickStatus = (status: string) => statuses[status] ?? 'Status belum tersedia';
