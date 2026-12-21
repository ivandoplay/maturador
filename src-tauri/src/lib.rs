use rusqlite::{params, Connection};
use serde::Serialize;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::Manager;

struct Database(Mutex<Connection>);

#[derive(Serialize)]
struct Product {
    id: i64,
    code: String,
    name: String,
    category: String,
    brand: Option<String>,
    sale_price_cents: i64,
    quantity: i64,
    minimum_stock: i64,
    barcode: Option<String>,
}

fn database_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("motostock.sqlite3"))
}

fn initialize_database(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         CREATE TABLE IF NOT EXISTS products (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           code TEXT NOT NULL UNIQUE,
           barcode TEXT UNIQUE,
           name TEXT NOT NULL,
           category TEXT NOT NULL,
           brand TEXT,
           sale_price_cents INTEGER NOT NULL DEFAULT 0 CHECK(sale_price_cents >= 0),
           quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
           minimum_stock INTEGER NOT NULL DEFAULT 0 CHECK(minimum_stock >= 0),
           active INTEGER NOT NULL DEFAULT 1,
           created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
           updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
         );
         CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
         CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);"
    ).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_products(db: tauri::State<'_, Database>) -> Result<Vec<Product>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(
        "SELECT id, code, name, category, brand, sale_price_cents, quantity, minimum_stock, barcode
         FROM products WHERE active = 1 ORDER BY name COLLATE NOCASE"
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| Ok(Product {
        id: row.get(0)?,
        code: row.get(1)?,
        name: row.get(2)?,
        category: row.get(3)?,
        brand: row.get(4)?,
        sale_price_cents: row.get(5)?,
        quantity: row.get(6)?,
        minimum_stock: row.get(7)?,
        barcode: row.get(8)?,
    })).map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
fn create_product(
    db: tauri::State<'_, Database>,
    code: String,
    barcode: Option<String>,
    name: String,
    category: String,
    brand: Option<String>,
    sale_price_cents: i64,
    quantity: i64,
    minimum_stock: i64,
) -> Result<i64, String> {
    if code.trim().is_empty() || name.trim().is_empty() || category.trim().is_empty() {
        return Err("Código, nome e categoria são obrigatórios.".into());
    }
    if sale_price_cents < 0 || quantity < 0 || minimum_stock < 0 {
        return Err("Preço e quantidades não podem ser negativos.".into());
    }
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO products (code, barcode, name, category, brand, sale_price_cents, quantity, minimum_stock)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![code.trim(), barcode.filter(|v| !v.trim().is_empty()), name.trim(), category.trim(), brand, sale_price_cents, quantity, minimum_stock],
    ).map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let path = database_path(app.handle())?;
            let conn = Connection::open(path)?;
            initialize_database(&conn).map_err(std::io::Error::other)?;
            app.manage(Database(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![list_products, create_product])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar MotoStock PDV");
}
