const { Pool } = require('pg');

// Твои настройки подключения
const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

async function showMissingToponyms() {
    try {
        console.log('🔎 Ищу топонимы без координат...');
        console.log('---------------------------------');

        const { rows } = await pool.query(
            `SELECT name, district FROM toponyms_new WHERE lat IS NULL ORDER BY district, name`
        );

        if (rows.length === 0) {
            console.log('✅ Все топонимы имеют координаты! Список пуст.');
        } else {
            rows.forEach((row, index) => {
                console.log(`${index + 1}. [${row.district}] — ${row.name}`);
            });
            console.log('---------------------------------');
            console.log(`ИТОГО: ${rows.length} объектов без координат.`);
        }

    } catch (err) {
        console.error('❌ Ошибка при работе с базой:', err.message);
    } finally {
        await pool.end();
    }
}

showMissingToponyms();