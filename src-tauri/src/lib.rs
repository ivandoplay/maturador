use rusqlite::{params, Connection};
use serde::Serialize;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::Manager;

struct Database(Mutex<Connection>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Product {
    id: i64,
    code: String,
    barcode: Option<String>,
    name: String,
    category: String,
    brand: Option<String>,
    application: Option<String>,
    location: Option<String>,
    sale_price_cents: i64,
    quantity: i64,
    minimum_stock: i64,
}

fn database_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("motostock.sqlite3"))
}

fn add_column_if_missing(conn: &Connection, table: &str, column: &str, definition: &str) -> Result<(), String> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})")).map_err(|e| e.to_string())?;
    let columns = stmt.query_map([], |row| row.get::<_, String>(1)).map_err(|e| e.to_string())?;
    for name in columns {
        if name.map_err(|e| e.to_string())? == column {
            return Ok(());
        }
    }
    conn.execute_batch(&format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"))
        .map_err(|e| e.to_string())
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
         CREATE TABLE IF NOT EXISTS stock_movements (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           product_id INTEGER NOT NULL REFERENCES products(id),
           movement_type TEXT NOT NULL,
           quantity INTEGER NOT NULL CHECK(quantity > 0),
           previous_quantity INTEGER NOT NULL,
           new_quantity INTEGER NOT NULL,
           reason TEXT NOT NULL,
           created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
         );
         CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
         CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);"
    ).map_err(|e| e.to_string())?;
    add_column_if_missing(conn, "products", "application", "TEXT")?;
    add_column_if_missing(conn, "products", "location", "TEXT")?;
    Ok(())
}

fn read_product(row: &rusqlite::Row<'_>) -> rusqlite::Result<Product> {
    Ok(Product {
        id: row.get(0)?,
        code: row.get(1)?,
        barcode: row.get(2)?,
        name: row.get(3)?,
        category: row.get(4)?,
        brand: row.get(5)?,
        application: row.get(6)?,
        location: row.get(7)?,
        sale_price_cents: row.get(8)?,
        quantity: row.get(9)?,
        minimum_stock: row.get(10)?,
    })
}

#[tauri::command]
fn list_products(db: tauri::State<'_, Database>) -> Result<Vec<Product>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(
        "SELECT id, code, barcode, name, category, brand, application, location, sale_price_cents, quantity, minimum_stock
         FROM products WHERE active = 1 ORDER BY name COLLATE NOCASE"
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], read_product).map_err(|e| e.to_string())?;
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
    application: Option<String>,
    location: Option<String>,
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
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute(
        "INSERT INTO products (code, barcode, name, category, brand, application, location, sale_price_cents, quantity, minimum_stock)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            code.trim(),
            barcode.filter(|v| !v.trim().is_empty()),
            name.trim(),
            category.trim(),
            brand.filter(|v| !v.trim().is_empty()),
            application.filter(|v| !v.trim().is_empty()),
            location.filter(|v| !v.trim().is_empty()),
            sale_price_cents,
            quantity,
            minimum_stock
        ],
    ).map_err(|e| e.to_string())?;
    let id = tx.last_insert_rowid();
    if quantity > 0 {
        tx.execute(
            "INSERT INTO stock_movements (product_id, movement_type, quantity, previous_quantity, new_quantity, reason)
             VALUES (?1, 'entrada', ?2, 0, ?2, 'Estoque inicial no cadastro')",
            params![id, quantity],
        ).map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(id)
}

#[tauri::command]
fn update_product(
    db: tauri::State<'_, Database>,
    id: i64,
    code: String,
    barcode: Option<String>,
    name: String,
    category: String,
    brand: Option<String>,
    application: Option<String>,
    location: Option<String>,
    sale_price_cents: i64,
    minimum_stock: i64,
) -> Result<(), String> {
    if id <= 0 || code.trim().is_empty() || name.trim().is_empty() || category.trim().is_empty() {
        return Err("Código, nome e categoria são obrigatórios.".into());
    }
    if sale_price_cents < 0 || minimum_stock < 0 {
        return Err("Preço e estoque mínimo não podem ser negativos.".into());
    }
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn.execute(
        "UPDATE products SET code=?1, barcode=?2, name=?3, category=?4, brand=?5, application=?6,
         location=?7, sale_price_cents=?8, minimum_stock=?9, updated_at=CURRENT_TIMESTAMP
         WHERE id=?10 AND active=1",
        params![
            code.trim(),
            barcode.filter(|v| !v.trim().is_empty()),
            name.trim(),
            category.trim(),
            brand.filter(|v| !v.trim().is_empty()),
            application.filter(|v| !v.trim().is_empty()),
            location.filter(|v| !v.trim().is_empty()),
            sale_price_cents,
            minimum_stock,
            id
        ],
    ).map_err(|e| e.to_string())?;
    if changed == 0 { return Err("Produto não encontrado ou já inativo.".into()); }
    Ok(())
}

#[tauri::command]
fn deactivate_product(db: tauri::State<'_, Database>, id: i64) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let changed = conn.execute(
        "UPDATE products SET active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?1 AND active=1",
        params![id],
    ).map_err(|e| e.to_string())?;
    if changed == 0 { return Err("Produto não encontrado.".into()); }
    Ok(())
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
        .invoke_handler(tauri::generate_handler![
            list_products, create_product, update_product, deactivate_product
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar MotoStock PDV");
}
