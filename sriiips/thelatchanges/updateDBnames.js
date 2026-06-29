const { Pool } = require('pg');

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

// ЖЕСТКИЙ СПИСОК КАЗАХСКИХ ОРФОГРАФИЧЕСКИХ ИСПРАВЛЕНИЙ
const RENAME_MAP = {
    'ЖАМБЫЛ': {
        'аманкелдi': 'Амангелді',
        'букпа': 'Бұқпа',
        'былкылдак': 'Былқылдақ', // Для него обновятся и координаты
        'догалак': 'Доғалак',
        'караколь': 'Қаракөл',
        'омаколь': 'Омакөл',
        'таласколь': 'Таласкөл'
    },
    'ҚЫЗЫЛЖАР': {
        'акпас': 'Ақбас',
        'шашмурын': 'Шашмұрын',
        'кургаубай': 'Құрғаубай'
    },
    'МАМЛЮТ': {
        'бесказоба': 'Бесқазоба'
    }
};

function cleanName(name) {
    return String(name || '')
        .trim()
        .replace(/[.,;:!\s]+$/, '')
        .replace(/^[.,;:!\s]+/, '');
}

function cleanDistrict(dist) {
    return String(dist || '')
        .replace(/[\xA0\s]+/g, ' ')
        .trim()
        .toUpperCase();
}

async function runStrictUpdates() {
    try {
        console.log(`🎯 ЗАПУСК ОРФОГРАФИЧЕСКОЙ КОРРЕКЦИИ БД (БЕЗ EXCEL, ТОЛЬКО ИСПРАВЛЕНИЯ)...\n`);

        // Получаем все записи напрямую из БД
        const { rows: dbRows } = await pool.query(`SELECT id, name, district FROM toponyms_new`);

        let updatedCount = 0;

        // Открываем транзакцию для безопасности
        await pool.query('BEGIN');

        for (const row of dbRows) {
            const dbDistrict = cleanDistrict(row.district);
            const dbNameKey = cleanName(row.name).toLowerCase();

            // Если текущая запись есть в карте разрешенных орфографических правок
            if (RENAME_MAP[dbDistrict] && RENAME_MAP[dbDistrict][dbNameKey]) {
                const targetNewName = RENAME_MAP[dbDistrict][dbNameKey];

                // ХУК ДЛЯ БЫЛҚЫЛДАҚ (Обновляем буквы + ставим точные координаты)
                if (dbDistrict === 'ЖАМБЫЛ' && dbNameKey === 'былкылдак') {
                    await pool.query(
                        `UPDATE toponyms_new SET name = $1, lat = $2, lon = $3 WHERE id = $4`,
                        [targetNewName, 54.535833, 66.823889, row.id]
                    );
                    console.log(`✨ [${row.district.trim()}] Успешно обновлено. было: "${row.name}" и стало: "${targetNewName}" (координаты зафиксированы: 54.535833, 66.823889)`);
                } else {
                    // Обычное исправление букв для остальных объектов в БД
                    await pool.query(
                        `UPDATE toponyms_new SET name = $1 WHERE id = $2`,
                        [targetNewName, row.id]
                    );
                    console.log(`✏️  [${row.district.trim()}] Исправлена опечатка. было: "${row.name}" и стало: "${targetNewName}"`);
                }
                updatedCount++;
            }
        }

        await pool.query('COMMIT');

        console.log('\n' + '═'.repeat(60));
        console.log(`🏁 СИНХРОНИЗАЦИЯ БУКВ ЗАВЕРШЕНА`);
        console.log(`   Всего успешно исправлено названий в БД: ${updatedCount}`);
        console.log(`   Операции добавления (INSERT) и удаления (DELETE) были заблокированы.`);
        console.log('═'.repeat(60));

    } catch (err) {
        await pool.query('ROLLBACK');
        console.error("❌ Ошибка при исправлении букв в базе:", err.message);
    } finally {
        await pool.end();
    }
}

runStrictUpdates();