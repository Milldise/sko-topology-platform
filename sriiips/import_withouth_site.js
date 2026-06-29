const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port: 5432,
});

async function importData() {
    try {
        // Проверяем наличие файла перед стартом
        const workbook = xlsx.readFile('data1.xlsx');
        let totalCount = 0;

        for (const sheetName of workbook.SheetNames) {
            console.log(`\n>>> Өңделуде: ${sheetName}`);
            const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

            for (let row of data) {
                const rawName = row['Географиялық нысанның атауы'];
                if (!rawName) continue;

                const rawTag = (row['Географиялық нысанның тегі'] || '').toLowerCase();
                const etym = (row['Географиялық нысанның этимологиясы'] || '');

                // 1. Привязка к разделам (oikonym, hydronym, oronym)
                let mappedType = 'oikonym';
                if (rawTag.includes('гидр') || rawTag.includes('көл') || rawTag.includes('өзен')) mappedType = 'hydronym';
                if (rawTag.includes('орон') || rawTag.includes('тау') || rawTag.includes('белес')) mappedType = 'oronym';

                // 2. Определение subtype (өзен/көл) только по тексту из Excel
                let subtype = null;
                if (rawName.toLowerCase().includes('өзен') || etym.toLowerCase().includes('өзен')) subtype = 'өзен';
                else if (rawName.toLowerCase().includes('көл') || etym.toLowerCase().includes('көл')) subtype = 'көл';

                // 3. Прямая вставка в базу (координаты lat/lon ставим null)
                await pool.query(
                    `INSERT INTO toponyms_new (name, type, origin, description, district, lat, lon, subtype) 
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        rawName,
                        mappedType,
                        row['Географиялық нысанның тілдік тегі'],
                        etym,
                        sheetName,
                        null, // lat
                        null, // lon
                        subtype
                    ]
                );

                totalCount++;
            }
            console.log(`   ✔ Лист "${sheetName}" завершен.`);
        }
        console.log(`\n✅ Готово! В базу toponyms_new загружено объектов: ${totalCount}`);
    } catch (error) {
        console.error("❌ Ошибка при импорте:", error);
    } finally {
        await pool.end();
        process.exit();
    }
}

importData();