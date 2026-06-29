const XLSX = require('xlsx');
const path = require('path');

const OLD_FILE_PATH = path.join(__dirname, 'data_new.xlsx');
const NEW_FILE_PATH = "C:\\Users\\milyukov\\Downloads\\data_super_new.xlsx";

// Очистка имени от случайных запятых, точек и пробелов на концах
function cleanName(name) {
    return String(name || '')
        .trim()
        .toLowerCase()
        .replace(/[.,;:!\s]+$/, '')
        .replace(/^[.,;:!\s]+/, '');
}

// Нормализация тегов (убирает точки, скобки: "орон (буг)" -> "орон", "ойк." -> "ойк")
function normalizeTag(tag) {
    if (!tag) return '';
    return tag.toLowerCase()
        .split(/[\s(.]/)[0]
        .trim();
}

function loadFileData(filePath) {
    const workbook = XLSX.readFile(filePath);
    const fileData = {};

    workbook.SheetNames.forEach(sheetName => {
        const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
        if (data.length === 0) return;

        const headers = Object.keys(data[0]);
        const nameKey = headers.find(h => h.toLowerCase().includes('атауы'));
        const tagKey  = headers.find(h => h.toLowerCase().includes('тегі'));

        fileData[sheetName] = data.map(row => {
            const rawName = String(row[nameKey] || '').trim();
            const rawTag = String(row[tagKey] || '').trim();
            return {
                name: rawName,
                cleanedName: cleanName(rawName),
                tag: rawTag,
                normalizedTag: normalizeTag(rawTag)
            };
        }).filter(item => item.cleanedName !== '');
    });

    return fileData;
}

function compareFiles() {
    try {
        console.log(`🔄 Запуск глубокого постраничного анализа...\n`);

        const oldData = loadFileData(OLD_FILE_PATH);
        const newData = loadFileData(NEW_FILE_PATH);

        const summary = [];
        let totalAdded = 0;
        let totalRemoved = 0;
        let totalChanged = 0;

        const allDistricts = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));

        allDistricts.forEach(district => {
            const oldRows = oldData[district] || [];
            const newRows = newData[district] || [];

            // Группируем объекты по их очищенному имени: Map<имя, массив_объектов>
            const oldGroup = new Map();
            oldRows.forEach(r => {
                if (!oldGroup.has(r.cleanedName)) oldGroup.set(r.cleanedName, []);
                oldGroup.get(r.cleanedName).push(r);
            });

            const newGroup = new Map();
            newRows.forEach(r => {
                if (!newGroup.has(r.cleanedName)) newGroup.set(r.cleanedName, []);
                newGroup.get(r.cleanedName).push(r);
            });

            let added = [];
            let removed = [];
            let changed = [];

            // Собираем все уникальные имена в текущем районе
            const allNamesInDistrict = Array.from(new Set([...oldGroup.keys(), ...newGroup.keys()]));

            allNamesInDistrict.forEach(cleanedName => {
                const oldItems = oldGroup.get(cleanedName) || [];
                const newItems = newGroup.get(cleanedName) || [];

                // Списки для тех объектов, которые не совпали абсолютно полностью
                let unmatchedOld = [];
                let unmatchedNew = [...newItems];

                // 1 Шаг: Находим и вычеркиваем точные совпадения (Имя + Нормализованный тег)
                for (const oldItem of oldItems) {
                    const matchIndex = unmatchedNew.findIndex(newItem => newItem.normalizedTag === oldItem.normalizedTag);
                    if (matchIndex !== -1) {
                        unmatchedNew.splice(matchIndex, 1); // Удаляем из кандидатов на новые
                    } else {
                        unmatchedOld.push(oldItem); // Этот старый объект изменился или удален
                    }
                }

                // 2 Шаг: Сравниваем оставшиеся несовпадения
                const minLength = Math.min(unmatchedOld.length, unmatchedNew.length);

                // Фиксируем реальные изменения тегов
                for (let k = 0; k < minLength; k++) {
                    changed.push({
                        name: unmatchedNew[k].name,
                        oldTag: unmatchedOld[k].tag,
                        newTag: unmatchedNew[k].tag
                    });
                }

                // Излишек в новых — это реально добавленные объекты
                if (unmatchedNew.length > minLength) {
                    for (let k = minLength; k < unmatchedNew.length; k++) {
                        added.push(unmatchedNew[k].name);
                    }
                }

                // Излишек в старых — это реально удаленные объекты
                if (unmatchedOld.length > minLength) {
                    for (let k = minLength; k < unmatchedOld.length; k++) {
                        removed.push(unmatchedOld[k].name);
                    }
                }
            });

            if (added.length > 0 || removed.length > 0 || changed.length > 0) {
                summary.push({
                    district: district,
                    oldTotal: oldRows.length,
                    newTotal: newRows.length,
                    addedCount: added.length,
                    removedCount: removed.length,
                    changedCount: changed.length,
                    added,
                    removed,
                    changed
                });

                totalAdded += added.length;
                totalRemoved += removed.length;
                totalChanged += changed.length;
            }
        });

        if (summary.length === 0) {
            console.log("✅ Изменений не найдено! Файлы идентичны.");
            return;
        }

        console.log("📊 СВОДНАЯ ТАБЛИЦА ИЗМЕНЕНИЙ (БЕЗ ДУБЛИКАТОВ):");
        console.table(summary.map(s => ({
            "Район (Лист)": s.district,
            "Было строк": s.oldTotal,
            "Стало строк": s.newTotal,
            "🆕 Добавлено": s.addedCount,
            "❌ Удалено": s.removedCount,
            "✏️ Изменен тег": s.changedCount
        })));

        console.log("\n📝 ДЕТАЛЬНЫЙ ЛОГ РЕАЛЬНЫХ ИЗМЕНЕНИЙ:");
        summary.forEach(s => {
            console.log(`\n📍 Район: ${s.district}`);
            if (s.added.length > 0) {
                console.log(`  🆕 Добавлены объекты (${s.added.length}):`);
                s.added.forEach(name => console.log(`    + ${name}`));
            }
            if (s.removed.length > 0) {
                console.log(`  ❌ Удалены объекты (${s.removed.length}):`);
                s.removed.forEach(name => console.log(`    - ${name}`));
            }
            if (s.changed.length > 0) {
                console.log(`  ✏️ Изменился тег классификации (${s.changed.length}):`);
                s.changed.forEach(c => console.log(`    * ${c.name}: [${c.oldTag}] ➡️ [${c.newTag}]`));
            }
        });

        console.log('\n' + '═'.repeat(55));
        console.log(`🏁 АНАЛИЗ ЗАВЕРШЕН ЧИСТО`);
        console.log(`   Реально добавленных новых записей:  ${totalAdded}`);
        console.log(`   Реально удаленных записей:          ${totalRemoved}`);
        console.log(`   Реально изменившихся тегов:         ${totalChanged}`);
        console.log('═'.repeat(55));

    } catch (err) {
        console.error("❌ Ошибка при анализе:", err.message);
    }
}

compareFiles();