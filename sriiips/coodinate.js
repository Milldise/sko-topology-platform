const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db',
    password: 'Zach5461',
    port: 5432,
});

async function updateOnlyByName() {
    try {
        console.log("🚀 Запуск тотального обновления ТОЛЬКО ПО НАЗВАНИЮ...");
        console.log("⚠️ Внимание: районы игнорируются!");

        async function processFile(fileName, isSettlement = false) {
            const workbook = xlsx.readFile(fileName);
            const data = xlsx.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
            let count = 0;

            console.log(`\nОбработка файла: ${fileName}...`);

            for (let row of data) {
                // Извлекаем имя из нужной колонки
                let name = isSettlement
                    ? String(row['имяKZ'] || row['NAME'] || '').trim()
                    : String(row['имя'] || '').trim();

                let lon = isSettlement ? row['POINT_X'] : row['X_coord'];
                let lat = isSettlement ? row['POINT_Y'] : row['Y_coord'];

                if (!name || !lat) continue;

                // Очистка названия для логов
                const displayName = name.replace(/[,.\s]/g, '');

                // SQL: Ищем только по названию (точное совпадение без знаков ИЛИ Левенштейн)
                const res = await pool.query(
                    `UPDATE toponyms
                     SET lat = $1, lon = $2
                     WHERE (
                               -- 1. Сравнение без пробелов и запятых
                               REPLACE(REPLACE(name, ',', ''), ' ', '') ILIKE REPLACE(REPLACE($3, ',', ''), ' ', '')
                                   OR
                                   -- 2. Если буквы чуть-чуть отличаются (расстояние 1-2)
                               levenshtein(
                                       lower(REPLACE(REPLACE(name, ',', ''), ' ', '')),
                                       lower(REPLACE(REPLACE($3, ',', ''), ' ', ''))
                               ) <= 2
                               )`,
                    [lat, lon, name]
                );

                if (res.rowCount > 0) {
                    count += res.rowCount;
                    console.log(`✅ Найдено и обновлено: "${displayName}" (${res.rowCount} записей)`);
                }
            }
            console.log(`\nИТОГО по файлу ${fileName}: Обновлено ${count} строк в БД.`);
        }

        // Запуск для твоих файлов
        await processFile('ozera.xls', false);
        await processFile('oik1.xls', true);

    } catch (error) {
        console.error("❌ Ошибка при выполнении:", error);
    } finally {
        await pool.end();
        process.exit();
    }
}

updateOnlyByName();