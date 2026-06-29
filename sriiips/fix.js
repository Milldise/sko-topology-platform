const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port: 5432,
});

async function repairDatabase() {
    try {
        const workbook = xlsx.readFile('data.xlsx');
        console.log("🛠 Начинаю исправление категорий...");

        for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

            // ПРОВЕРКА: Если лист пустой, просто идем дальше
            if (!rows || rows.length === 0) {
                console.log(`⏩ Пропускаю пустой лист: ${sheetName}`);
                continue;
            }

            // Ищем индексы колонок
            const headers = rows[0].map(h => h ? String(h).toLowerCase().replace(/\s/g, '') : '');
            const nameIdx = headers.findIndex(h => h.includes('атауы'));
            const tagIdx = headers.findIndex(h => h.includes('тегі'));
            const etymIdx = headers.findIndex(h => h.includes('этимологиясы'));

            if (nameIdx === -1 || tagIdx === -1) {
                console.log(`⚠️ В листе "${sheetName}" не найдены колонки "Атауы" или "Тегі". Пропускаю.`);
                continue;
            }

            console.log(`\nРайон: ${sheetName} | Колонки: Атауы(${nameIdx}), Тегі(${tagIdx})`);

            for (let i = 1; i < rows.length; i++) {
                const row = rows[i];
                if (!row || !row[nameIdx]) continue;

                const rawName = String(row[nameIdx]).trim();
                const rawTag = String(row[tagIdx] || '').toLowerCase().trim();
                const etym = String(row[etymIdx] || '').toLowerCase();

                let mappedType = 'oikonym';
                if (rawTag.includes('гидр') || rawTag.includes('көл') || rawTag.includes('өзен')) {
                    mappedType = 'hydronym';
                } else if (rawTag.includes('орон') || rawTag.includes('тау')) {
                    mappedType = 'oronym';
                }

                let subtype = null;
                if (rawName.toLowerCase().includes('өзен') || etym.includes('өзен')) {
                    subtype = 'өзен';
                } else if (rawName.toLowerCase().includes('көл') || etym.includes('көл')) {
                    subtype = 'көл';
                }

                await pool.query(
                    `UPDATE toponyms_new
                     SET type = $1, subtype = $2
                     WHERE name = $3 AND district = $4`,
                    [mappedType, subtype, rawName, sheetName]
                );
            }
            console.log(`✅ Район ${sheetName} исправлен.`);
        }

        console.log("\n🚀 ВСЁ ГОТОВО! Категории во всех районах обновлены.");
    } catch (error) {
        console.error("❌ Ошибка:", error);
    } finally {
        await pool.end();
        process.exit();
    }
}

repairDatabase();