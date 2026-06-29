const XLSX = require('xlsx');
const path = require('path');

const FILE_PATH = 'data_new.xlsx';

function analyze() {
    try {
        const workbook = XLSX.readFile(path.join(__dirname, FILE_PATH));
        const stats = [];

        console.log(`📊 Умный анализ файла: ${FILE_PATH} (поиск по ключевым словам)\n`);

        workbook.SheetNames.forEach(sheetName => {
            const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
            if (data.length === 0) return;

            // Динамический поиск колонок (игнорируем пробелы и регистр)
            const headers = Object.keys(data[0]);
            const nameKey = headers.find(h => h.toLowerCase().includes('атауы'));
            const tagKey  = headers.find(h => h.toLowerCase().includes('тегі'));

            let counts = { district: sheetName, oikonyms: 0, hydronyms: 0, oronyms: 0, total: data.length };

            data.forEach(row => {
                const name = String(row[nameKey] || '').toLowerCase();
                const tag  = String(row[tagKey] || '').toLowerCase();

                // ЛОГИКА ОПРЕДЕЛЕНИЯ:
                // 1. Сначала смотрим на ТЕГ (если он есть)
                // 2. Если тега нет, ищем КЛЮЧЕВЫЕ СЛОВА в названии
                let type = 'oikonym';

                const isHydro = tag.includes('гидр') || tag.includes('көл') || tag.includes('өзен') ||
                    name.includes('көл') || name.includes('өзен') || name.includes('бұлақ') || name.includes('арна');

                const isOro = tag.includes('орон') || tag.includes('тау') || tag.includes('белес') ||
                    name.includes('тау') || name.includes('шоқы') || name.includes('төбе') || name.includes('жота');

                if (isHydro) {
                    type = 'hydronym';
                    counts.hydronyms++;
                } else if (isOro) {
                    type = 'oronym';
                    counts.oronyms++;
                } else {
                    counts.oikonyms++;
                }
            });

            stats.push(counts);
        });

        console.table(stats.map(s => ({
            "Район": s.district,
            "🏠 Ойконимы": s.oikonyms,
            "💧 Гидронимы": s.hydronyms,
            "⛰️ Оронимы": s.oronyms,
            "Всего": s.total
        })));

    } catch (err) {
        console.error("❌ Ошибка:", err.message);
    }
}

analyze();