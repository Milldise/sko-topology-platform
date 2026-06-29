const { Pool } = require('pg');
const axios = require('axios');

const API_KEY = '1db95d48-f304-4e20-bb0c-984fa3308e9a';

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function startGeocoding() {
    try {
        // ВАЖНО: берем только свежедобавленные записи без координат
        const { rows } = await pool.query(
            `SELECT id, name, district FROM toponyms_new WHERE lat IS NULL AND is_new = true`
        );

        if (rows.length === 0) {
            console.log("✅ Все новые записи уже имеют координаты или новых записей нет.");
            return;
        }

        console.log(`🚀 Найдено НОВЫХ объектов для поиска: ${rows.length}`);

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < rows.length; i++) {
            const item = rows[i];
            const districtStr = item.district ? `${item.district} ауданы,` : '';
            const query = `Казахстан, Северо-Казахстанская область, ${districtStr} ${item.name}`;

            try {
                const response = await axios.get('https://geocode-maps.yandex.ru/1.x/', {
                    params: {
                        apikey: API_KEY,
                        geocode: query,
                        format: 'json',
                        results: 1
                    }
                });

                const geoCollection = response.data.response.GeoObjectCollection;
                const foundObjects = geoCollection.featureMember;

                if (foundObjects.length > 0) {
                    const pos = foundObjects[0].GeoObject.Point.pos;
                    const [lon, lat] = pos.split(' ').map(Number);

                    await pool.query(
                        `UPDATE toponyms_new SET lat = $1, lon = $2 WHERE id = $3`,
                        [lat, lon, item.id]
                    );

                    console.log(`[${i + 1}/${rows.length}] ✅ "${item.name}" -> ${lat}, ${lon}`);
                    successCount++;
                } else {
                    console.log(`[${i + 1}/${rows.length}] ❌ Не найдено: "${item.name}"`);
                    failCount++;
                }

            } catch (err) {
                console.error(`[${i + 1}/${rows.length}] ⚠️ Ошибка для "${item.name}":`, err.message);
                failCount++;
            }

            await delay(200); // 5 запросов в секунду
        }

        console.log('\n' + '═'.repeat(45));
        console.log(`🏁 ГЕОКОДИРОВАНИЕ НОВЫХ ЗАПИСЕЙ ЗАВЕРШЕНО`);
        console.log(`   Успешно добавлено точек: ${successCount}`);
        console.log(`   Не удалось найти:         ${failCount}`);
        console.log('═'.repeat(45));

    } catch (error) {
        console.error('❌ Ошибка:', error);
    } finally {
        await pool.end();
    }
}

startGeocoding();