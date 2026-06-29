const xlsx = require('xlsx');
const { Pool } = require('pg');
const path = require('path');

// Локальные настройки (IntelliJ будет стучаться в твой локальный Postgres)
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461', // Твой локальный пароль
    port: 5432,
});

// Твоя логика определения типов
const detectType = (tag) => {
    const t = (tag || '').toLowerCase();
    if (t.includes('гидр') || t.includes('көл') || t.includes('өзен')) return 'hydronym';
    if (t.includes('орон') || t.includes('тау') || t.includes('белес')) return 'oronym';
    return 'oikonym';
};

async function startImport() {
    try {
        // Укажи имя файла, который мы создали скриптом сравнения
        const filePath = path.join(__dirname, 'DISTRICTS_NEW_DATA.xlsx');
        const workbook = xlsx.readFile(filePath);
        let count = 0;

        console.log("🚀 Начинаю импорт в локальную БД...");

        for (const sheetName of workbook.SheetNames) {
            const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
            if (data.length === 0) continue;

            for (const row of data) {
                // Ищем имя в разных вариантах заголовков
                const name = row['Географиялық нысанның атауы'] || row['Аудан атауы'] || row['СҚО ТОПОНИМДЕРІ'];
                if (!name) continue;

                const rawTag = row['Географиялық нысанның тегі'] || '';
                const origin = row['Географиялық нысанның тілдік тегі'] || '';
                const desc = row['Географиялық нысанның этимологиясы'] || '';

                await pool.query(
                    `INSERT INTO toponyms_new (name, type, origin, description, district, is_new)
                     VALUES ($1, $2, $3, $4, $5, $6)`,
                    [name.trim(), detectType(rawTag), origin, desc, sheetName, true]
                );
                count++;
            }
            console.log(`✅ Район [${sheetName}] импортирован.`);
        }

        console.log(`\n🎉 Готово! Добавлено ${count} новых записей с пометкой is_new = true`);

    } catch (err) {
        console.error("❌ Ошибка:", err.message);
    } finally {
        await pool.end();
    }
}

startImport();