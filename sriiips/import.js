const xlsx = require('xlsx');
const { Pool } = require('pg');
const axios = require('axios');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port: 5432,
});

// Умная функция: ищет координаты + определяет тип (река/озеро) через карту
async function getDetailsFromMap(name, district) {
    const queries = [
        `${name}, ${district}, Солтүстік Қазақстан`,
        `${name}, Солтүстік Қазақстан`
    ];

    for (const q of queries) {
        try {
            const response = await axios.get(`https://nominatim.openstreetmap.org/search`, {
                params: { q: q, format: 'json', limit: 1, addressdetails: 1 },
                headers: { 'User-Agent': 'ToponymProject/1.0' }
            });

            if (response.data.length > 0) {
                const item = response.data[0];
                let autoSubtype = null;

                // Проверяем, что карта говорит о типе объекта
                if (item.type === 'river' || item.class === 'waterway') autoSubtype = 'өзен';
                if (item.type === 'lake' || item.type === 'water') autoSubtype = 'көл';

                return { lat: item.lat, lon: item.lon, mapType: autoSubtype };
            }
        } catch (e) { continue; }
    }
    return { lat: null, lon: null, mapType: null };
}

async function importData() {
    try {
        const workbook = xlsx.readFile('data1.xlsx');

        for (const sheetName of workbook.SheetNames) {
            console.log(`\n>>> Өңделуде: ${sheetName} (Район)`);
            const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

            for (let row of data) {
                const rawName = row['Географиялық нысанның атауы'];
                if (!rawName) continue;

                const rawTag = (row['Географиялық нысанның тегі'] || '').toLowerCase();
                const etym = (row['Географиялық нысанның этимологиясы'] || '');

                // 1. Привязка к разделам сайта (Сөздік)
                let mappedType = 'oikonym';
                if (rawTag.includes('гидр') || rawTag.includes('көл') || rawTag.includes('өзен')) mappedType = 'hydronym';
                if (rawTag.includes('орон') || rawTag.includes('тау') || rawTag.includes('белес')) mappedType = 'oronym';

                // 2. Определение subtype (Река/Озеро)
                let subtype = null;
                // Сначала проверяем текст в Excel (название или описание)
                if (rawName.toLowerCase().includes('өзен') || etym.toLowerCase().includes('өзен')) subtype = 'өзен';
                else if (rawName.toLowerCase().includes('көл') || etym.toLowerCase().includes('көл')) subtype = 'көл';

                console.log(`Іздеу: ${rawName}...`);
                const mapData = await getDetailsFromMap(rawName, sheetName);

                // Если в Excel не нашли, а карта подсказала — берем данные карты
                if (!subtype) subtype = mapData.mapType;

                await pool.query(
                    `INSERT INTO toponyms_new (name, type, origin, description, district, lat, lon, subtype) 
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        rawName,
                        mappedType,
                        row['Географиялық нысанның тілдік тегі'],
                        etym,
                        sheetName,
                        mapData.lat,
                        mapData.lon,
                        subtype
                    ]
                );

                // Обязательная пауза 1.2 сек, чтобы сервер Nominatim нас не забанил
                await new Promise(r => setTimeout(r, 1200));
            }
        }
        console.log("\n✅ Барлық мәліметтер базаға сәтті жүктелді!");
    } catch (error) {
        console.error("Қате орын алды:", error);
    } finally {
        await pool.end();
        process.exit();
    }
}

importData();