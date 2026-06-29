const xlsx = require('xlsx');
const { Pool } = require('pg');

const pool = new Pool({
    user:     'postgres',
    host:     'localhost',
    database: 'toponyms_db_new',
    password: 'Zach5461',
    port:     5432,
});

// ─── Нормализация: убираем пробелы, знаки, приводим к нижнему регистру ────────
function normalize(str) {
    return String(str || '')
        .trim()
        .toLowerCase()
        .replace(/[,.\-–—]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// ─── Расстояние Левенштейна ────────────────────────────────────────────────────
function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= m; i++)
        for (let j = 1; j <= n; j++)
            dp[i][j] = a[i-1] === b[j-1]
                ? dp[i-1][j-1]
                : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    return dp[m][n];
}

// ─── Поиск и обновление записи в БД ───────────────────────────────────────────
async function findAndUpdate(rawName, lat, lon, district, maxDist = 2) {
    if (!rawName || !district || isNaN(lat) || isNaN(lon)) return false;

    const normTarget = normalize(rawName);
    const normDistrict = normalize(district);

    // 1. ТОЧНЫЙ ПОИСК: имя + район
    let res = await pool.query(
        `UPDATE toponyms_new
         SET lat = $1, lon = $2
         WHERE LOWER(name) = $3 AND LOWER(district) LIKE $4
         RETURNING id`,
        [lat, lon, normTarget, `%${normDistrict}%`]
    );

    if (res.rowCount > 0) {
        console.log(`  ✅ [точно]     "${rawName}" (${district})`);
        return true;
    }

    // 2. ФАЗЗИ-ПОИСК: тоже только в пределах этого района
    const candidates = await pool.query(
        `SELECT id, name FROM toponyms_new WHERE lat IS NULL AND LOWER(district) LIKE $1`,
        [`%${normDistrict}%`]
    );

    let bestId   = null;
    let bestName = null;
    let bestDist = Infinity;

    for (const row of candidates.rows) {
        const dist = levenshtein(normTarget, normalize(row.name));
        if (dist < bestDist) {
            bestDist = dist;
            bestId   = row.id;
            bestName = row.name;
        }
    }

    if (bestId !== null && bestDist <= maxDist) {
        await pool.query(
            `UPDATE toponyms_new SET lat = $1, lon = $2 WHERE id = $3`,
            [lat, lon, bestId]
        );
        console.log(`  🔶 [фаззи d=${bestDist}] "${rawName}" → "${bestName}"`);
        return true;
    }

    console.log(`  ⬜ Не найдено:  "${rawName}"`);
    return false;
}

// ─── Файл 1: Озёра ────────────────────────────────────────────────────────────
async function updateLakes(fileName) {
    console.log(`\n🌊 Озёра: ${fileName}`);
    const wb   = xlsx.readFile(fileName);
    const rows = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });

    let ok = 0, skip = 0;
    for (const row of rows) {
        const name = String(row['имя'] || '').trim();
        const lon  = parseFloat(row['X_coord']);
        const lat  = parseFloat(row['Y_coord']);
        const dist = String(row['аудан'] || '').trim(); // ВЗЯЛИ РАЙОН ИЗ EXCEL

        if (!name || !dist || isNaN(lat) || isNaN(lon)) { skip++; continue; }
        // ПЕРЕДАЕМ 4 АРГУМЕНТА:
        (await findAndUpdate(name, lat, lon, dist)) ? ok++ : skip++;
    }
    console.log(`  → Обновлено: ${ok}, не найдено: ${skip}`);
}

// ─── Файл 2: Ойконимы ─────────────────────────────────────────────────────────
async function updateOikonyms(fileName) {
    console.log(`\n🏘️  Ойконимы: ${fileName}`);
    const wb   = xlsx.readFile(fileName);
    const rows = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });

    let ok = 0, skip = 0;
    for (const row of rows) {
        const name = String(row['имяKZ'] || row['NAME'] || '').trim();
        const lon  = parseFloat(row['POINT_X']);
        const lat  = parseFloat(row['POINT_Y']);
        const dist = String(row['район'] || '').trim(); // ИЛИ КАК ТАМ НАЗВАНА КОЛОНКА

        if (!name || !dist || isNaN(lat) || isNaN(lon)) { skip++; continue; }
        // ПЕРЕДАЕМ 4 АРГУМЕНТА:
        (await findAndUpdate(name, lat, lon, dist)) ? ok++ : skip++;
    }
    console.log(`  → Обновлено: ${ok}, не найдено: ${skip}`);
}

// ─── Файл 3: Оронимы ─────────────────────────────────────────────────────────
async function updateOronyms(fileName) {
    console.log(`\n⛰️  Оронимы: ${fileName}`);
    const wb   = xlsx.readFile(fileName);
    const rows = xlsx.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });

    let ok = 0, skip = 0;
    for (const row of rows) {
        const rawName = String(row['атауы'] || '').trim();
        const lat = parseFloat(row['LAT_WGS']);
        const lon = parseFloat(row['LON_WGS']);
        const dist = String(row['аудан'] || '').trim(); // ВЗЯЛИ РАЙОН

        const nameForSearch = rawName.replace(/\s+т\s*$/, '').trim();

        if (!nameForSearch || !dist || isNaN(lat) || isNaN(lon)) { skip++; continue; }
        // ПЕРЕДАЕМ 4 АРГУМЕНТА:
        (await findAndUpdate(nameForSearch, lat, lon, dist)) ? ok++ : skip++;
    }
    console.log(`  → Обновлено: ${ok}, не найдено: ${skip}`);
}

// ─── Запуск ───────────────────────────────────────────────────────────────────
async function main() {
    try {
        console.log('🚀 Обновление координат...');

        await updateLakes('ozera.xls');
        await updateOikonyms('oik1.xls');
        await updateOronyms('oronyms.xls');   // ← имя твоего файла с оронимами

        // Итог
        const { rows } = await pool.query(`
            SELECT
                COUNT(*)                                    AS total,
                COUNT(*) FILTER (WHERE lat IS NOT NULL)    AS with_coords,
                COUNT(*) FILTER (WHERE lat IS NULL)        AS without_coords
            FROM toponyms_new
        `);
        const r = rows[0];
        console.log(`
📊 Итог:
   Всего:         ${r.total}
   С координатами:${r.with_coords}
   Без координат: ${r.without_coords}`);

    } catch (err) {
        console.error('❌ Ошибка:', err);
    } finally {
        await pool.end();
        process.exit();
    }
}

main();