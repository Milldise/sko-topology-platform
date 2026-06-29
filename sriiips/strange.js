const fs = require('fs');
const axios = require('axios');

const API_KEY = '1db95d48-f304-4e20-bb0c-984fa3308e9a';
const CSV_FILENAME = 'strange_toponyms_coords.csv';

// Все данные из твоего документа, включая тип топонима [cite: 4, 34, 48, 85, 94, 101, 106]
const toponyms = [
    { name: "Бородавкино", district: "Жамбыл", type: "гидроним" },
    { name: "Головастое", district: "Жамбыл", type: "гидроним" },
    { name: "Коврово", district: "Жамбыл", type: "гидроним" },
    { name: "Козявочное", district: "Жамбыл", type: "гидроним" },
    { name: "Коновязкино", district: "Жамбыл", type: "гидроним" },
    { name: "Лобзоватое", district: "Жамбыл", type: "гидроним" },
    { name: "Лопатковое", district: "Жамбыл", type: "гидроним" },
    { name: "Масакөл", district: "Жамбыл", type: "гидроним" },
    { name: "Мұжық", district: "Жамбыл", type: "гидроним" },
    { name: "Палочное", district: "Жамбыл", type: "гидроним" },
    { name: "Пьяное", district: "Жамбыл", type: "гидроним" },
    { name: "Умывальное", district: "Жамбыл", type: "гидроним" },
    { name: "Собачье", district: "Жамбыл", type: "гидроним" },
    { name: "Вонючее", district: "Жамбыл", type: "гидроним" },
    { name: "Сандырақ", district: "Жамбыл", type: "гидроним" },
    { name: "Қымызды", district: "Жамбыл", type: "гидроним" },
    { name: "Угловое", district: "Жамбыл", type: "гидроним" },
    { name: "Кемпір", district: "Жамбыл", type: "гидроним" },
    { name: "Қойтікен", district: "Жамбыл", type: "гидроним" },
    { name: "Гнилое", district: "Жамбыл", type: "гидроним" },
    { name: "Горькое", district: "Жамбыл", type: "гидроним" },
    { name: "Поганое", district: "Жамбыл", type: "гидроним" },
    { name: "Долбилово", district: "Жамбыл", type: "гидроним" },
    { name: "Винное", district: "Мағжан", type: "гидроним" },
    { name: "Большая Пузыриха", district: "Қызылжар", type: "гидроним" },
    { name: "Жабағыит", district: "Қызылжар", type: "гидроним" },
    { name: "Калачик", district: "Қызылжар", type: "гидроним" },
    { name: "Калачики", district: "Қызылжар", type: "гидроним" },
    { name: "Кисельное", district: "Қызылжар", type: "гидроним" },
    { name: "Курейное", district: "Қызылжар", type: "гидроним" },
    { name: "Убиенное", district: "Қызылжар", type: "гидроним" },
    { name: "Харчевое", district: "Қызылжар", type: "гидроним" },
    { name: "Чайное", district: "Қызылжар", type: "гидроним" },
    { name: "Ямка", district: "Қызылжар", type: "гидроним" },
    { name: "Қатанай", district: "Мамлют", type: "ойконим" },
    { name: "Пробуждение", district: "Мамлют", type: "гидроним" },
    { name: "Пчелино", district: "Мамлют", type: "гидроним" },
    { name: "Алыпқаш", district: "Мамлют", type: "гидроним" },
    { name: "Арықбалық", district: "Мамлют", type: "гидроним" },
    { name: "Бармақ", district: "Мамлют", type: "гидроним" },
    { name: "Бозой", district: "Мамлют", type: "гидроним" },
    { name: "Большой Кабан", district: "Мамлют", type: "гидроним" },
    { name: "Большой Пеган", district: "Мамлют", type: "гидроним" },
    { name: "Глистоватое", district: "Мамлют", type: "гидроним" },
    { name: "Головастик", district: "Мамлют", type: "гидроним" },
    { name: "Голышонок", district: "Мамлют", type: "гидроним" },
    { name: "Горелое", district: "Мамлют", type: "гидроним" },
    { name: "Грязное", district: "Мамлют", type: "гидроним" },
    { name: "Заднее", district: "Мамлют", type: "гидроним" },
    { name: "Золотое", district: "Мамлют", type: "гидроним" },
    { name: "Канава", district: "Мамлют", type: "гидроним" },
    { name: "Качалки", district: "Мамлют", type: "гидроним" },
    { name: "Карьер", district: "Мамлют", type: "гидроним" },
    { name: "Козявочное", district: "Мамлют", type: "гидроним" },
    { name: "Конопляное", district: "Мамлют", type: "гидроним" },
    { name: "Косматое", district: "Мамлют", type: "гидроним" },
    { name: "Қабан", district: "Мамлют", type: "гидроним" },
    { name: "Қалдыаман", district: "Мамлют", type: "гидроним" },
    { name: "Қиыната", district: "Мамлют", type: "гидроним" },
    { name: "Мохнатое", district: "Мамлют", type: "гидроним" },
    { name: "Плавущее", district: "Мамлют", type: "гидроним" },
    { name: "Поганник", district: "Мамлют", type: "гидроним" },
    { name: "Подушка", district: "Мамлют", type: "гидроним" },
    { name: "Рубашное", district: "Мамлют", type: "гидроним" },
    { name: "Свиное", district: "Мамлют", type: "гидроним" },
    { name: "Торфяное", district: "Мамлют", type: "гидроним" },
    { name: "Шашмұрын", district: "Мамлют", type: "гидроним" },
    { name: "Большой Изюм", district: "Тайынша", type: "ойконим" },
    { name: "Шұңқыркөл", district: "Тайынша", type: "ойконим" },
    { name: "Калачик", district: "Тайынша", type: "ойконим" },
    { name: "Виноградов", district: "Тайынша", type: "ойконим" },
    { name: "Зеленый Гай", district: "Тайынша", type: "ойконим" },
    { name: "Золотрунное", district: "Тайынша", type: "ойконим" },
    { name: "Чермошнянка", district: "Тайынша", type: "ойконим" },
    { name: "Лиственное", district: "Тайынша", type: "гидроним" },
    { name: "Добаво", district: "Тайынша", type: "ороним" },
    { name: "Тачерган", district: "Тайынша", type: "ороним" },
    { name: "Мортық", district: "Ш.Уалиханов", type: "ойконим" },
    { name: "Жолан", district: "Ш.Уалиханов", type: "гидроним" },
    { name: "Қадиман", district: "Ш.Уалиханов", type: "гидроним" },
    { name: "Шашай", district: "Ш.Уалиханов", type: "гидроним" },
    { name: "Өгiзкөл", district: "Ш.Уалиханов", type: "гидроним" },
    { name: "Золотая Нива", district: "Ш.Уалиханов", type: "ороним" },
    { name: "61 Клетка", district: "Ш.Уалиханов", type: "ороним" },
    { name: "21 Клетка", district: "Ш.Уалиханов", type: "ороним" },
    { name: "10 Клетка", district: "Ш.Уалиханов", type: "ороним" },
    { name: "Развалины", district: "Ш.Уалиханов", type: "ороним" },
    { name: "Одиссей", district: "Ш.Уалиханов", type: "ороним" },
    { name: "Красный Коваль", district: "Ш.Уалиханов", type: "ороним" },
    { name: "Коноваловка", district: "Шал Ақын", type: "ойконим" },
    { name: "Кривощёково", district: "Шал Ақын", type: "ойконим" },
    { name: "Меней", district: "Шал Ақын", type: "ойконим" },
    { name: "Құртай", district: "Шал Ақын", type: "ойконим" },
    { name: "Неждановка", district: "Шал Ақын", type: "ойконим" },
    { name: "Ступинки", district: "Шал Ақын", type: "ойконим" },
    { name: "Казота", district: "Шал Ақын", type: "гидроним" },
    { name: "Калужское", district: "Шал Ақын", type: "гидроним" },
    { name: "Курья", district: "Шал Ақын", type: "гидроним" },
    { name: "Линёво", district: "Шал Ақын", type: "гидроним" },
    { name: "Ложок", district: "Айыртау", type: "гидроним" },
    { name: "Лисмакурга", district: "Айыртау", type: "ороним" },
    { name: "Бебекөл", district: "Аққайың", type: "гидроним" },
    { name: "Мысли", district: "Аққайың", type: "гидроним" },
    { name: "Конеферма", district: "Аққайың", type: "гидроним" },
    { name: "Сумки", district: "Есіл", type: "гидроним" },
    { name: "Штаны", district: "Есіл", type: "гидроним" },
    { name: "Қыземшек", district: "Ғ.Мүсірепов", type: "ороним" }
];

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function startGeocoding() {
    console.log(`🚀 Найдено странных названий для поиска: ${toponyms.length}`);

    // Создаем CSV файл и записываем заголовки. Добавил Type!
    const csvHeader = "\uFEFFName,District,Type,Lat,Lon\n";
    fs.writeFileSync(CSV_FILENAME, csvHeader, 'utf8');

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < toponyms.length; i++) {
        const item = toponyms[i];
        const districtStr = item.district ? `${item.district} ауданы,` : '';
        const query = `Казахстан, Северо-Казахстанская область, ${districtStr} ${item.name}`;

        let lat = '';
        let lon = '';

        try {
            const response = await axios.get('https://geocode-maps.yandex.ru/1.x/', {
                params: {
                    apikey: API_KEY,
                    geocode: query,
                    format: 'json',
                    results: 1
                }
            });

            const geoCollection = response.data.response.GeoObjectCollection;
            const foundObjects = geoCollection.featureMember;

            if (foundObjects.length > 0) {
                const pos = foundObjects[0].GeoObject.Point.pos;
                const coords = pos.split(' ').map(Number);
                lon = coords[0];
                lat = coords[1];

                console.log(`[${i + 1}/${toponyms.length}] ✅ "${item.name}" -> ${lat}, ${lon}`);
                successCount++;
            } else {
                console.log(`[${i + 1}/${toponyms.length}] ❌ Не найдено: "${item.name}"`);
                failCount++;
            }

        } catch (err) {
            console.error(`[${i + 1}/${toponyms.length}] ⚠️ Ошибка для "${item.name}":`, err.message);
            failCount++;
        }

        // Записываем строку в CSV. Добавил item.type!
        const csvRow = `"${item.name}","${item.district}","${item.type}",${lat},${lon}\n`;
        fs.appendFileSync(CSV_FILENAME, csvRow, 'utf8');

        // Пауза 200 мс (Яндекс разрешает до 5 запросов в секунду)
        await delay(200);
    }

    console.log('\n' + '═'.repeat(45));
    console.log(`🏁 ГЕОКОДИРОВАНИЕ ЗАВЕРШЕНО`);
    console.log(`   Файл сохранен как: ${CSV_FILENAME}`);
    console.log(`   Успешно найдено точек: ${successCount}`);
    console.log(`   Не удалось найти:         ${failCount}`);
    console.log('═'.repeat(45));
}

startGeocoding();