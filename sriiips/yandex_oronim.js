const { Pool } = require('pg');

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

async function deleteDistricts() {
    try {
        console.log("🧹 Начинаю поиск и удаление административных районов...");

        // 1. Сначала считаем, сколько их
        const checkSql = `
            SELECT COUNT(*) FROM toponyms_new
            WHERE type = 'oikonym'
              AND (name ILIKE '%ауданы%' OR name ILIKE '%округі%')
        `;
        const countRes = await pool.query(checkSql);
        const count = countRes.rows[0].count;

        if (count === "0") {
            console.log("✅ Записей со словом 'ауданы' или 'округі' не найдено.");
            return;
        }

        console.log(`⚠️ Найдено объектов для удаления: ${count}. Выполняю DELETE...`);

        // 2. Удаляем
        const deleteSql = `
            DELETE FROM toponyms_new 
            WHERE type = 'oikonym' 
            AND (name ILIKE '%ауданы%' OR name ILIKE '%округі%')
        `;
        const res = await pool.query(deleteSql);

        console.log('═'.repeat(45));
        console.log(`🚀 ЧИСТКА ЗАВЕРШЕНА`);
        console.log(`📊 Удалено записей: ${res.rowCount}`);
        console.log('═'.repeat(45));

        // 3. Финальная проверка - что осталось из ойконимов (для контроля)
        const sample = await pool.query("SELECT name FROM toponyms_new WHERE type = 'oikonym' LIMIT 5");
        console.log("Оставшиеся ойконимы (пример):", sample.rows.map(r => r.name));

    } catch (err) {
        console.error('❌ Ошибка:', err.message);
    } finally {
        await pool.end();
        process.exit();
    }
}

deleteDistricts();