const xlsx = require('xlsx');
const { Pool } = require('pg');

// Настройки подключения
const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

/**
 * Ультра-нормализация с поддержкой транслита
 * Превращает и "Kruglyy" и "Круглый" в одну и ту же строку "круглыи"
 */
function superNormalize(str) {
    if (!str) return '';
    let s = String(str).toLowerCase().trim();

    // Замена латиницы на кириллицу (транслит)
    const translit = {
        'sh': 'ш', 'ch': 'ч', 'zh': 'ж', 'yu': 'ю', 'ya': 'я', 'iy': 'и', 'yy': 'ы',
        'a': 'а', 'b': 'б', 'v': 'в', 'g': 'г', 'd': 'д', 'e': 'е', 'z': 'з', 'i': 'и',
        'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н', 'o': 'о', 'p': 'п', 'r': 'р', 's': 'с',
        't': 'т', 'u': 'у', 'f': 'ф', 'h': 'х', 'y': 'ы', 'j': 'й'
    };

    // Сначала сложные сочетания букв
    s = s.replace(/sh/g, 'ш').replace(/ch/g, 'ч').replace(/zh/g, 'ж').replace(/yu/g, 'ю').replace(/ya/g, 'я');
    // Потом одиночные
    for (let key in translit) { s = s.split(key).join(translit[key]); }

    // Казахские буквы и мусор
    const kazMap = {
        'ә': 'а', 'ғ': 'г', 'қ': 'к', 'ң': 'н', 'ө': 'о', 'ұ': 'у', 'ү': 'у', 'і': 'и', 'i': 'и',
        'ё': 'е', 'й': 'и', 'ь': '', 'ъ': ''
    };
    for (let key in kazMap) { s = s.split(key).join(kazMap[key]); }

    // Оставляем только буквы и цифры
    return s.replace(/[^а-я0-9]/gi, '').trim();
}

/**
 * Поиск в БД по списку имен
 */
async function tryUpdate(namesArray, lat, lon) {
    if (!namesArray || namesArray.length === 0) return false;

    for (let rawName of namesArray) {
        const normName = superNormalize(rawName);
        if (normName.length < 3) continue; // Пропускаем слишком короткие

        // Ищем в БД, игнорируя запятые и точки в именах
        const res = await pool.query(`
            UPDATE toponyms_new 
            SET lat = $1, lon = $2 
            WHERE lat IS NULL AND (
                LOWER(REGEXP_REPLACE(name, '[^a-zA-Zа-яА-ЯёЁәғқңөұүһі0-9]', '', 'g')) = $3
                OR translate(LOWER(name), 'әғқңөұүһіёйьъ', 'агкнооуухинии') = $3
            )
            RETURNING id, name
        `, [lat, lon, normName]);

        if (res.rowCount > 0) {
            console.log(`  ✅ Найдено: "${rawName}" -> "${res.rows[0].name}"`);
            return true;
        }
    }
    return false;
}

async function startImport() {
    const fileName = 'kz.xlsx'; // Укажи свой файл
    console.log(`🚀 Начинаю импорт из ${fileName}...`);

    try {
        const wb = xlsx.readFile(fileName);
        const rows = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        let count = 0;

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];

            // Собираем все варианты имен из трех колонок
            let names = [];
            if (row['name']) names.push(row['name']);
            if (row['asciiname']) names.push(row['asciiname']);
            if (row['alternatenames']) {
                // Разбиваем список альтернативных имен через запятую
                const alts = String(row['alternatenames']).split(',').map(s => s.trim());
                names = names.concat(alts);
            }

            const lat = parseFloat(row['latitude']);
            const lon = parseFloat(row['longitude']);

            if (await tryUpdate(names, lat, lon)) {
                count++;
            }

            if (i % 100 === 0 && i > 0) {
                console.log(`   ...обработано ${i} строк...`);
            }
        }

        // Финальная статистика
        const stats = await pool.query(`
            SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE lat IS NOT NULL) as has_coords 
            FROM toponyms_new
        `);

        console.log('\n' + '═'.repeat(40));
        console.log(`🏁 ГОТОВО!`);
        console.log(`   Обновлено за этот запуск: ${count}`);
        console.log(`   Итого с координатами: ${stats.rows[0].has_coords} из ${stats.rows[0].total}`);
        console.log('═'.repeat(40));

    } catch (err) {
        console.error('❌ Ошибка:', err.message);
    } finally {
        await pool.end();
    }
}

startImport();