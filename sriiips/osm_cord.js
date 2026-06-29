const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

/**
 * Продвинутая нормализация: убираем латиницу, спецсимволы
 * и ГЕОГРАФИЧЕСКИЕ ТЕРМИНЫ (озеро, река и т.д.)
 */
function powerNormalize(str) {
    if (!str) return '';
    let s = String(str).toLowerCase().trim();

    const terms = [
        'озеро', 'река', 'село', 'поселок', 'ауыл', 'ауылы', 'ст', 'станция',
        'оз', 'р', 'с', 'п', 'б', 'г', 'гора', 'сопка', 'уо', 'урочище'
    ];
    const re = new RegExp('\\b(' + terms.join('|') + ')\\b', 'g');
    s = s.replace(re, '');

    const map = {
        'sh': 'ш', 'ch': 'ч', 'zh': 'ж', 'yu': 'ю', 'ya': 'я',
        'ә': 'а', 'ғ': 'г', 'қ': 'к', 'ң': 'н', 'ө': 'о', 'ұ': 'у', 'ү': 'у', 'і': 'и',
        'i': 'и', 'ё': 'е', 'й': 'и', 'ь': '', 'ъ': ''
    };
    s = s.replace(/sh/g, 'ш').replace(/ch/g, 'ч').replace(/zh/g, 'ж').replace(/yu/g, 'ю').replace(/ya/g, 'я');
    for (let key in map) { s = s.split(key).join(map[key]); }

    return s.replace(/[^a-zа-я0-9]/gi, '').trim();
}

function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= m; i++)
        for (let j = 1; j <= n; j++)
            dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    return dp[m][n];
}

async function findAndUpdate(namesArray, lat, lon) {
    if (!namesArray.length || isNaN(lat) || isNaN(lon)) return false;

    for (let rawName of namesArray) {
        const normName = powerNormalize(rawName);
        if (normName.length < 2) continue;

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
            console.log(`  ✅ [точно] "${rawName}" -> "${res.rows[0].name}"`);
            return true;
        }
    }

    const normSearchName = powerNormalize(namesArray[0]);
    if (normSearchName.length > 4) {
        const candidates = await pool.query(`SELECT id, name FROM toponyms_new WHERE lat IS NULL`);
        for (let cand of candidates.rows) {
            if (levenshtein(normSearchName, powerNormalize(cand.name)) <= 1) {
                await pool.query(`UPDATE toponyms_new SET lat = $1, lon = $2 WHERE id = $3`, [lat, lon, cand.id]);
                console.log(`  🔶 [фаззи] "${namesArray[0]}" -> "${cand.name}"`);
                return true;
            }
        }
    }

    return false;
}

async function processOsmFile(fileName) {
    console.log(`🚀 Читаю OSM файл: ${fileName}...`);
    try {
        const wb = xlsx.readFile(fileName);
        const rows = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

        if (rows.length > 0) {
            console.log("\n--- ОТЛАДКА ФАЙЛА ---");
            console.log("📌 Названия колонок (заголовки):", Object.keys(rows[0]));
            console.log("📌 Первые 3 строки данных:");
            console.log(JSON.stringify(rows.slice(0, 3), null, 2));
            console.log("---------------------\n");
        } else {
            console.log("⚠️ Файл пуст!");
            return;
        }

        let count = 0;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            let names = [];
            if (row['name'])    names.push(row['name']);
            if (row['name:ru']) names.push(row['name:ru']);
            if (row['name:kk']) names.push(row['name:kk']);
            if (row['alt_name']) names = names.concat(String(row['alt_name']).split(','));

            const lat = parseFloat(row['@lat'] || row['lat'] || row['Latitude']);
            const lon = parseFloat(row['@lon'] || row['lon'] || row['Longitude']);

            if (await findAndUpdate(names, lat, lon)) {
                count++;
            }
        }

        const stats = await pool.query(`SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE lat IS NOT NULL) as has_coords FROM toponyms_new`);
        console.log(`\n🏆 ГОТОВО! Обновлено: ${count}. Итого: ${stats.rows[0].has_coords} из ${stats.rows[0].total}`);

    } catch (err) {
        console.error('❌ Ошибка:', err.message);
    } finally {
        await pool.end();
    }
}

processOsmFile('kz_1.xlsx');