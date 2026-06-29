/**
 * СКРИПТ 1: Импорт топонимов из data.xlsx
 * Район берется СТРОГО из названия листа.
 */

const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

// ─── Определение типа ─────────────────────────────────────────────────────────
function detectType(rawTag) {
    const t = (rawTag || '').toLowerCase();
    if (t.includes('гидр') || t.includes('көл') || t.includes('өзен')) return 'hydronym';
    if (t.includes('орон') || t.includes('тау') || t.includes('белес'))  return 'oronym';
    return 'oikonym';
}

function detectSubtype(name, description, rawTag) {
    const hay = [name, description, rawTag].join(' ').toLowerCase();
    if (hay.includes('өзен') || hay.includes('река'))  return 'өзен';
    if (hay.includes('көл')  || hay.includes('озеро')) return 'көл';
    return null;
}

// ─── Поиск индекса колонки по ключевому слову ─────────────────────────────────
function findCol(headers, keyword) {
    return headers.findIndex(h =>
        String(h || '').toLowerCase().replace(/\s/g, '').includes(keyword)
    );
}

// ─── Приоритет типов ──────────────────────────────────────────────────────────
const TYPE_PRIORITY = { oronym: 3, hydronym: 2, oikonym: 1 };

function mergeType(existing, incoming) {
    return (TYPE_PRIORITY[incoming] || 0) > (TYPE_PRIORITY[existing] || 0)
        ? incoming
        : existing;
}

// ─── Главная функция ───────────────────────────────────────────────────────────
async function importData() {
    try {
        const workbook = xlsx.readFile('data1.xlsx');
        const allRows = new Map();
        let totalConflicts = 0;

        for (const sheetName of workbook.SheetNames) {
            const rows = xlsx.utils.sheet_to_json(
                workbook.Sheets[sheetName],
                { header: 1, defval: '' }
            );

            if (!rows || rows.length < 2) {
                console.log(`⏩ Пропускаю пустой лист: "${sheetName}"`);
                continue;
            }

            const headers   = rows[0];
            const nameIdx   = findCol(headers, 'атауы');
            const tagIdx    = findCol(headers, 'тегі');
            const originIdx = findCol(headers, 'тілдік');
            const etymIdx   = findCol(headers, 'этимологиясы');
            // Колонку "бөлінісі" больше не ищем

            if (nameIdx === -1) {
                console.log(`⚠️  "${sheetName}": колонка "атауы" не найдена`);
                continue;
            }

            console.log(`📄 Лист "${sheetName}" — обрабатываю...`);

            for (let i = 1; i < rows.length; i++) {
                const row  = rows[i];
                const name = String(row[nameIdx] || '').trim();
                if (!name) continue;

                const rawTag      = tagIdx    !== -1 ? String(row[tagIdx]    || '').trim() : '';
                const origin      = originIdx !== -1 ? String(row[originIdx] || '').trim() : '';
                const description = etymIdx   !== -1 ? String(row[etymIdx]   || '').trim() : '';

                // РАЙОН: теперь только имя листа
                const district    = sheetName;

                const type    = detectType(rawTag);
                const subtype = detectSubtype(name, description, rawTag);
                const key     = `${name.toLowerCase()}||${district.toLowerCase()}`;

                if (allRows.has(key)) {
                    const prev       = allRows.get(key);
                    const mergedType = mergeType(prev.type, type);

                    if (mergedType !== prev.type) {
                        totalConflicts++;
                        allRows.set(key, { ...prev, type: mergedType, subtype: subtype || prev.subtype });
                    }
                } else {
                    allRows.set(key, { name, type, subtype, origin, description, district });
                }
            }
        }

        console.log(`\n📦 Уникальных записей: ${allRows.size}`);
        console.log(`\n💾 Записываю в базу данных toponyms_new...`);

        for (const rec of allRows.values()) {
            await pool.query(
                `INSERT INTO toponyms_new (name, type, subtype, origin, description, district)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [rec.name, rec.type, rec.subtype, rec.origin, rec.description, rec.district]
            );
        }

        console.log(`\n🎉 Готово! Районы теперь называются как листы в Excel.`);

    } catch (err) {
        console.error('❌ Ошибка:', err);
    } finally {
        await pool.end();
        process.exit();
    }
}

importData();