const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

try {
    require('osmtogeojson');
} catch (e) {
    console.log('📦 Библиотека osmtogeojson не найдена. Устанавливаю...');
    execSync('npm install osmtogeojson', { stdio: 'inherit' });
}

const osmtogeojson = require('osmtogeojson');

const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'js');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'sko.geojson');

function getDistrictId(name) {
    const n = name.toLowerCase();
    if (n.includes('жамбыл')) return 'zhambyl';
    if (n.includes('мамлют')) return 'mamlyut';
    if (n.includes('қызылжар') || n.includes('кызылжар')) return 'kyzylzhar';
    if (n.includes('жұмабаев') || n.includes('жумабаев')) return 'magzhan';
    if (n.includes('аққайың') || n.includes('аккайын')) return 'akkayyn';
    if (n.includes('есіл') || n.includes('есиль')) return 'esil';
    if (n.includes('шал')) return 'shalakyn';
    if (n.includes('тимирязев')) return 'timiryazev';
    if (n.includes('айыртау')) return 'aiyrtau';
    if (n.includes('мүсірепов') || n.includes('мусрепов')) return 'musrepov';
    if (n.includes('тайынша') || n.includes('тайынш')) return 'taynshin';
    if (n.includes('ақжар') || n.includes('акжар')) return 'akzhar';
    if (n.includes('уәлиханов') || n.includes('уалиханов')) return 'ualikhanov';
    return null;
}

async function downloadBorders() {
    try {
        console.log('🌐 Подключение к серверам OpenStreetMap (Overpass API)...');

        const overpassQL = `
            [out:json][timeout:90];
            area["name:ru"="Северо-Казахстанская область"]->.sko;
            (
              relation["admin_level"="6"](area.sko);
            );
            out geom;
        `;

        const url = 'https://overpass-api.de/api/interpreter';

        const response = await fetch(url, {
            method: 'POST',
            body: 'data=' + encodeURIComponent(overpassQL),
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'User-Agent': 'SKOToponymsProject/1.0 (milyukov_educational_project)'
            }
        });

        if (!response.ok) throw new Error(`Ошибка сервера OSM: ${response.statusText}`);

        const osmData = await response.json();
        console.log('⚡ Данные успешно получены! Начинаю конвертацию в высокоточный GeoJSON...');

        const geoJSON = osmtogeojson(osmData);

        // Фильтруем и размечаем полигоны
        const validFeatures = geoJSON.features.filter(feature => {
            // Пропускаем линии границ (LineString), оставляем только сплошные полигоны районов
            if (feature.geometry.type !== 'Polygon' && feature.geometry.type !== 'MultiPolygon') return false;

            // ИСПРАВЛЕНО: osmtogeojson кладет теги напрямую в properties
            const props = feature.properties || {};
            const name = props['name:ru'] || props['name'] || '';
            const districtId = getDistrictId(name);

            if (districtId) {
                feature.properties = { id: districtId };
                console.log(`✅ Обработан район: "${name}" ➡️ назначен id: "${districtId}"`);
                return true;
            }
            return false;
        });

        const finalGeoJSON = {
            type: 'FeatureCollection',
            features: validFeatures
        };

        if (!fs.existsSync(OUTPUT_DIR)) {
            fs.mkdirSync(OUTPUT_DIR, { recursive: true });
        }

        fs.writeFileSync(OUTPUT_FILE, JSON.stringify(finalGeoJSON, null, 2), 'utf-8');

        console.log('\n' + '═'.repeat(60));
        console.log(`🏁 СБОРКА ЗАВЕРШЕНА УСПЕШНО!`);
        console.log(`   Файл сохранен: ${OUTPUT_FILE}`);
        console.log(`   Количество собранных районов: ${validFeatures.length} из 13`);
        console.log('═'.repeat(60));

    } catch (error) {
        console.error('❌ Произошла ошибка при сборке границ:', error.message);
    }
}

downloadBorders();