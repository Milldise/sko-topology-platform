const express = require("express");
const path = require("path");
const { Pool } = require("pg"); // Подключаем базу

const app = express();
const PORT = process.env.PORT || 3000;

// Настройка базы данных (замени на свои данные)
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'toponyms_db_new',
    password: 'enter-your-password',
    port: 5432,
});

// Настройка шаблонизатора EJS
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));

// --- МАРШРУТЫ ---

// Главная
app.get("/", (req, res) => {
    res.render("index");
});

// Динамическая страница для типов (Ойконимы, Гидронимы и т.д.)
app.get("/category/:type", async (req, res) => {
    const type = req.params.type;

    // Словарь для заголовков
    const titles = {
        oikonym: "Ойконимдер",
        hydronym: "Гидронимдер",
        oronym: "Оронимдер"
    };

    try {
        const result = await pool.query("SELECT * FROM toponyms_new WHERE type = $1", [type]);
        console.log(`[DATABASE] Успешно получено ${result.rows.length} записей для категории: ${type}`);
        res.render("category-list", {
            categoryType: type,
            title: titles[type] || type, // Красивый заголовок для <title>
            items: result.rows
        });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// Страница конкретного топонима (с картой)
app.get("/toponym/:id", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM toponyms_new WHERE id = $1", [req.params.id]);
        const toponym = result.rows[0];
        res.render("toponym-detail", { toponym });
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.get("/map", (req, res) => {
    res.render("map");
});

// Маршрут для страницы заданий
app.get("/tasks", (req, res) => {
    res.render("tasks");
});

// Маршрут для страницы игр
app.get("/games", (req, res) => {
    res.render("games");
});

app.get('/facts', (req, res) => {
    res.render('facts');
});

app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`));
