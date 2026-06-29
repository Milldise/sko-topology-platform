const { Pool } = require('pg');
const axios = require('axios');

// --- НАСТРОЙКИ ---
const YANDEX_API_KEY = '1db95d48-f304-4e20-bb0c-984fa3308e9a';

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

// Пауза 250мс (4 запроса в секунду), чтобы Яндекс был доволен
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function updateAllOronyms() {
    try {
        // 1. Берем ВСЕ оронимы из базы данных
        console.log("📥 Получаю список оронимов из базы данных...");
        const { rows } = await pool.query(
            `SELECT id, name, district FROM toponyms_new WHERE type = 'oronym'`
        );

        if (rows.length === 0) {
            console.log("❌ Оронимы не найдены в таблице. Проверь колонку 'type'.");
            return;
        }

        console.log(`🚀 Найдено оронимов: ${rows.length}. Начинаю геокодирование через Яндекс...`);
        console.log(`⚠️ Лимит бесплатного API: 1000 запросов в сутки.\n`);

        let success = 0;
        let fail = 0;

        for (let i = 0; i < rows.length; i++) {
            const oro = rows[i];

            // Очищаем название от лишних знаков (запятые, точки)
            const cleanName = oro.name.replace(/[,.]$/g, '').trim();

            // Формируем запрос: СКО, Район, Название
            const query = `Казахстан, Северо-Казахстанская область, ${oro.district || ''}, ${cleanName}`;

            try {
                const response = await axios.get('https://geocode-maps.yandex.ru/1.x/', {
                    params: {
                        apikey: YANDEX_API_KEY,
                        geocode: query,
                        format: 'json',
                        results: 1
                    }
                });

                const found = response.data.response.GeoObjectCollection.featureMember;

                if (found.length > 0) {
                    const pos = found[0].GeoObject.Point.pos; // формат "lon lat"
                    const [lon, lat] = pos.split(' ').map(Number);

                    // Обновляем запись в БД
                    await pool.query(
                        `UPDATE toponyms_new SET lat = $1, lon = $2 WHERE id = $3`,
                        [lat, lon, oro.id]
                    );

                    console.log(`[${i + 1}/${rows.length}] ✅ "${cleanName}" -> ${lat}, ${lon}`);
                    success++;
                } else {
                    console.log(`[${i + 1}/${rows.length}] ❌ Не найдено в Яндексе: "${cleanName}"`);
                    fail++;
                }

            } catch (err) {
                console.error(`[${i + 1}/${rows.length}] 🔥 Ошибка API для "${cleanName}":`, err.message);
                // Если лимит исчерпан (403), лучше остановиться
                if (err.response && err.response.status === 403) {
                    console.log("🛑 Лимит API исчерпан (403). Скрипт остановлен.");
                    break;
                }
                fail++;
            }

            // Небольшая задержка
            await delay(250);
        }

        console.log('\n' + '═'.repeat(45));
        console.log(`🏁 ОБРАБОТКА ОРОНИМОВ ЗАВЕРШЕНА`);
        console.log(`   Успешно обновлено: ${success}`);
        console.log(`   Не удалось найти:  ${fail}`);
        console.log('═'.repeat(45));

    } catch (err) {
        console.error('❌ Глобальная ошибка:', err);
    } finally {
        await pool.end();
        process.exit();
    }
}

updateAllOronyms();