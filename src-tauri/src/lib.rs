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
         CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1);
         CREATE TABLE IF NOT EXISTS suppliers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contact TEXT, phone TEXT, email TEXT, notes TEXT, active INTEGER NOT NULL DEFAULT 1);
         INSERT OR IGNORE INTO categories(name) VALUES ('Peças de motor'),('Freios'),('Transmissão'),('Elétrica'),('Pneus e câmaras'),('Filtros e lubrificantes'),('Suspensão'),('Carroceria'),('Acessórios'),('Ferramentas'),('Outros');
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
         CREATE TABLE IF NOT EXISTS sales (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
           status TEXT NOT NULL DEFAULT 'concluida',
           created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
         );
         CREATE TABLE IF NOT EXISTS sale_items (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           sale_id INTEGER NOT NULL REFERENCES sales(id),
           product_id INTEGER NOT NULL REFERENCES products(id),
           product_name TEXT NOT NULL,
           product_code TEXT NOT NULL,
           quantity INTEGER NOT NULL CHECK(quantity > 0),
           unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents >= 0),
           subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents >= 0)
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

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaleLineInput {
    product_id: i64,
    quantity: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Sale {
    id: i64,
    total_cents: i64,
    item_count: i64,
    status: String,
    created_at: String,
}

#[tauri::command]
fn list_sales(db: tauri::State<'_, Database>, limit: Option<i64>) -> Result<Vec<Sale>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(
        "SELECT s.id, s.total_cents, COALESCE(SUM(i.quantity),0), s.status, s.created_at
         FROM sales s LEFT JOIN sale_items i ON i.sale_id=s.id
         GROUP BY s.id ORDER BY s.id DESC LIMIT ?1"
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map(params![limit.unwrap_or(200).clamp(1, 1000)], |row| {
        Ok(Sale { id:row.get(0)?, total_cents:row.get(1)?, item_count:row.get(2)?, status:row.get(3)?, created_at:row.get(4)? })
    }).map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
fn create_sale(db: tauri::State<'_, Database>, items: Vec<SaleLineInput>) -> Result<i64, String> {
    if items.is_empty() { return Err("Adicione pelo menos um produto à venda.".into()); }
    let mut quantities = std::collections::BTreeMap::<i64, i64>::new();
    for item in items {
        if item.product_id <= 0 || item.quantity <= 0 {
            return Err("Produto ou quantidade inválida.".into());
        }
        let entry = quantities.entry(item.product_id).or_insert(0);
        *entry = entry.checked_add(item.quantity).ok_or("Quantidade excede o limite permitido.")?;
    }
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let mut prepared = Vec::new();
    let mut total: i64 = 0;
    for (product_id, quantity) in quantities {
        let product: (String, String, i64, i64) = tx.query_row(
            "SELECT name, code, sale_price_cents, quantity FROM products WHERE id=?1 AND active=1",
            params![product_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        ).map_err(|_| format!("Produto {product_id} não encontrado ou inativo."))?;
        if product.3 < quantity {
            return Err(format!("Estoque insuficiente para {}. Disponível: {}.", product.0, product.3));
        }
        let subtotal = product.2.checked_mul(quantity).ok_or("Valor da venda excede o limite permitido.")?;
        total = total.checked_add(subtotal).ok_or("Total da venda excede o limite permitido.")?;
        prepared.push((product_id, quantity, product.0, product.1, product.2, product.3, subtotal));
    }
    tx.execute("INSERT INTO sales (total_cents) VALUES (?1)", params![total]).map_err(|e| e.to_string())?;
    let sale_id = tx.last_insert_rowid();
    for (product_id, quantity, name, code, price, previous, subtotal) in prepared {
        let next = previous - quantity;
        tx.execute(
            "INSERT INTO sale_items (sale_id, product_id, product_name, product_code, quantity, unit_price_cents, subtotal_cents)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![sale_id, product_id, name, code, quantity, price, subtotal]
        ).map_err(|e| e.to_string())?;
        tx.execute(
            "UPDATE products SET quantity=?1, updated_at=CURRENT_TIMESTAMP WHERE id=?2",
            params![next, product_id]
        ).map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO stock_movements (product_id, movement_type, quantity, previous_quantity, new_quantity, reason)
             VALUES (?1, 'saida', ?2, ?3, ?4, ?5)",
            params![product_id, quantity, previous, next, format!("Venda #{sale_id}")]
        ).map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(sale_id)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StockMovement {
    id: i64,
    product_id: i64,
    product_name: String,
    product_code: String,
    movement_type: String,
    quantity: i64,
    previous_quantity: i64,
    new_quantity: i64,
    reason: String,
    created_at: String,
}

#[tauri::command]
fn list_stock_movements(db: tauri::State<'_, Database>, limit: Option<i64>) -> Result<Vec<StockMovement>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(
        "SELECT m.id, m.product_id, p.name, p.code, m.movement_type, m.quantity,
                m.previous_quantity, m.new_quantity, m.reason, m.created_at
         FROM stock_movements m JOIN products p ON p.id = m.product_id
         ORDER BY m.id DESC LIMIT ?1"
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map(params![limit.unwrap_or(250).clamp(1, 1000)], |row| {
        Ok(StockMovement {
            id: row.get(0)?, product_id: row.get(1)?, product_name: row.get(2)?,
            product_code: row.get(3)?, movement_type: row.get(4)?, quantity: row.get(5)?,
            previous_quantity: row.get(6)?, new_quantity: row.get(7)?, reason: row.get(8)?,
            created_at: row.get(9)?,
        })
    }).map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
fn adjust_stock(
    db: tauri::State<'_, Database>,
    product_id: i64,
    movement_type: String,
    quantity: i64,
    reason: String,
) -> Result<i64, String> {
    if product_id <= 0 || quantity < 0 || reason.trim().is_empty() {
        return Err("Informe um produto, uma quantidade válida e o motivo.".into());
    }
    if !["entrada", "saida", "ajuste"].contains(&movement_type.as_str()) {
        return Err("Tipo de movimentação inválido.".into());
    }
    if movement_type != "ajuste" && quantity == 0 {
        return Err("A quantidade deve ser maior que zero.".into());
    }
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let current: i64 = tx.query_row(
        "SELECT quantity FROM products WHERE id=?1 AND active=1",
        params![product_id], |row| row.get(0)
    ).map_err(|_| "Produto não encontrado ou inativo.".to_string())?;
    let next = match movement_type.as_str() {
        "entrada" => current.checked_add(quantity).ok_or("Quantidade excede o limite permitido.")?,
        "saida" => current.checked_sub(quantity).filter(|v| *v >= 0)
            .ok_or("Estoque insuficiente para essa saída.")?,
        _ => quantity,
    };
    let difference = (next - current).abs();
    if difference == 0 { return Err("O saldo informado é igual ao estoque atual.".into()); }
    let recorded_type = if movement_type == "ajuste" { "ajuste" } else { movement_type.as_str() };
    tx.execute(
        "UPDATE products SET quantity=?1, updated_at=CURRENT_TIMESTAMP WHERE id=?2",
        params![next, product_id]
    ).map_err(|e| e.to_string())?;
    tx.execute(
        "INSERT INTO stock_movements (product_id, movement_type, quantity, previous_quantity, new_quantity, reason)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![product_id, recorded_type, difference, current, next, reason.trim()]
    ).map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(next)
}


#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CatalogEntry { id:i64, name:String, active:bool }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Supplier { id:i64, name:String, contact:Option<String>, phone:Option<String>, email:Option<String>, notes:Option<String>, active:bool }

#[tauri::command]
fn list_categories(db:tauri::State<'_,Database>)->Result<Vec<CatalogEntry>,String>{
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 let mut st=conn.prepare("SELECT id,name,active FROM categories WHERE active=1 ORDER BY name COLLATE NOCASE").map_err(|e|e.to_string())?;
 let rows=st.query_map([],|r|Ok(CatalogEntry{id:r.get(0)?,name:r.get(1)?,active:r.get::<_,i64>(2)?==1})).map_err(|e|e.to_string())?;
 rows.collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string())
}
#[tauri::command]
fn save_category(db:tauri::State<'_,Database>,id:Option<i64>,name:String)->Result<i64,String>{
 let name=name.trim(); if name.is_empty(){return Err("Informe o nome da categoria.".into());}
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 if let Some(id)=id {
  let previous: String=conn.query_row("SELECT name FROM categories WHERE id=?1 AND active=1",params![id],|r|r.get(0)).map_err(|_|"Categoria não encontrada.".to_string())?;
  let tx=conn.unchecked_transaction().map_err(|e|e.to_string())?;
  tx.execute("UPDATE categories SET name=?1 WHERE id=?2",params![name,id]).map_err(|e|e.to_string())?;
  tx.execute("UPDATE products SET category=?1,updated_at=CURRENT_TIMESTAMP WHERE category=?2",params![name,previous]).map_err(|e|e.to_string())?;
  tx.commit().map_err(|e|e.to_string())?;Ok(id)
 } else {conn.execute("INSERT INTO categories(name) VALUES(?1)",params![name]).map_err(|e|e.to_string())?;Ok(conn.last_insert_rowid())}
}
#[tauri::command]
fn deactivate_category(db:tauri::State<'_,Database>,id:i64)->Result<(),String>{
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 let used:i64=conn.query_row("SELECT COUNT(*) FROM products WHERE category=(SELECT name FROM categories WHERE id=?1)",params![id],|r|r.get(0)).map_err(|e|e.to_string())?;
 if used>0{return Err("Essa categoria está vinculada a produtos. Altere os produtos antes de arquivá-la.".into())}
 conn.execute("UPDATE categories SET active=0 WHERE id=?1",params![id]).map_err(|e|e.to_string())?;Ok(())
}
#[tauri::command]
fn list_suppliers(db:tauri::State<'_,Database>)->Result<Vec<Supplier>,String>{
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 let mut st=conn.prepare("SELECT id,name,contact,phone,email,notes,active FROM suppliers WHERE active=1 ORDER BY name COLLATE NOCASE").map_err(|e|e.to_string())?;
 let rows=st.query_map([],|r|Ok(Supplier{id:r.get(0)?,name:r.get(1)?,contact:r.get(2)?,phone:r.get(3)?,email:r.get(4)?,notes:r.get(5)?,active:r.get::<_,i64>(6)?==1})).map_err(|e|e.to_string())?;
 rows.collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string())
}
#[tauri::command]
fn save_supplier(db:tauri::State<'_,Database>,id:Option<i64>,name:String,contact:Option<String>,phone:Option<String>,email:Option<String>,notes:Option<String>)->Result<i64,String>{
 let name=name.trim();if name.is_empty(){return Err("Informe o nome do fornecedor.".into())}
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 if let Some(id)=id {let n=conn.execute("UPDATE suppliers SET name=?1,contact=?2,phone=?3,email=?4,notes=?5 WHERE id=?6 AND active=1",params![name,contact,phone,email,notes,id]).map_err(|e|e.to_string())?;if n==0{return Err("Fornecedor não encontrado.".into())}Ok(id)}
 else {conn.execute("INSERT INTO suppliers(name,contact,phone,email,notes) VALUES(?1,?2,?3,?4,?5)",params![name,contact,phone,email,notes]).map_err(|e|e.to_string())?;Ok(conn.last_insert_rowid())}
}
#[tauri::command]
fn deactivate_supplier(db:tauri::State<'_,Database>,id:i64)->Result<(),String>{
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 conn.execute("UPDATE suppliers SET active=0 WHERE id=?1 AND active=1",params![id]).map_err(|e|e.to_string())?;Ok(())
}
#[tauri::command]
fn create_backup(app:tauri::AppHandle,db:tauri::State<'_,Database>)->Result<String,String>{
 let source=database_path(&app)?;
 let backup_dir=app.path().app_data_dir().map_err(|e|e.to_string())?.join("backups");
 fs::create_dir_all(&backup_dir).map_err(|e|e.to_string())?;
 let stamp=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e|e.to_string())?.as_secs();
 let target=backup_dir.join(format!("motostock-{stamp}.sqlite3"));
 let conn=db.0.lock().map_err(|e|e.to_string())?;
 conn.execute_batch("PRAGMA wal_checkpoint(FULL);").map_err(|e|e.to_string())?;
 fs::copy(&source,&target).map_err(|e|e.to_string())?;
 Ok(target.to_string_lossy().to_string())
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
            list_products, create_product, update_product, deactivate_product, list_stock_movements, adjust_stock, list_sales, create_sale, list_categories, save_category, deactivate_category, list_suppliers, save_supplier, deactivate_supplier, create_backup
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar MotoStock PDV");
}
