const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db',
    password: 'Zach5461',
    port: 5432,
});

async function finalSync() {
    try {
        console.log("🚀 Запуск супер-поиска без привязки к названиям колонок...");

        async function processFile(fileName) {
            const workbook = xlsx.readFile(fileName);
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            // Превращаем в массив массивов, чтобы не зависеть от имен колонок
            const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 });

            console.log(`\n📄 Файл: ${fileName}. Строк: ${rows.length}`);
            let updatedCount = 0;

            for (let i = 1; i < rows.length; i++) { // Пропускаем заголовок
                const row = rows[i];
                if (!row || row.length === 0) continue;

                // 1. Пытаемся найти Название и Координаты по смыслу (позиции в строке)
                // На основе твоего скрина: NAME это 2-й столбец (индекс 1), POINT_X это 5-й (индекс 4), POINT_Y это 6-й (индекс 5)
                let nameExcel = String(row[1] || row[3] || '').trim(); // Проверяем колонку NAME или имяKZ
                let lon = parseFloat(row[4] || row[27]); // X
                let lat = parseFloat(row[5] || row[28]); // Y

                if (!nameExcel || isNaN(lat) || isNaN(lon)) continue;

                // Специальный лог для Зари, чтобы ты видел процесс
                if (nameExcel.includes('Заря')) {
                    console.log(`🔎 Нашел Зарю в Excel! Пробую обновить в БД... (Коорд: ${lat}, ${lon})`);
                }

                // 2. Бронебойный SQL-запрос
                // Мы удаляем все знаки препинания и пробелы из обоих названий
                const res = await pool.query(
                    `UPDATE toponyms 
                     SET lat = $1, lon = $2 
                     WHERE regexp_replace(name, '[^а-яА-ЯёЁa-zA-Z0-9]', '', 'g') 
                     ILIKE regexp_replace($3, '[^а-яА-ЯёЁa-zA-Z0-9]', '', 'g')`,
                    [lat, lon, nameExcel]
                );

                if (res.rowCount > 0) {
                    updatedCount += res.rowCount;
                }
            }
            console.log(`📊 Итог по ${fileName}: Обновлено записей: ${updatedCount}`);
        }

        await processFile('ozera.xls');
        await processFile('oik1.xls');

    } catch (error) {
        console.error("❌ Ошибка:", error);
    } finally {
        await pool.end();
        process.exit();
    }
}

finalSync();