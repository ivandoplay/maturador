import { FormEvent, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Activity, AlertTriangle, Barcode, Bike, Boxes, ChartNoAxesCombined,
  ClipboardList, LayoutDashboard, Package, Plus, Search, Settings,
  ShoppingCart, Truck, Wrench, Pencil, Archive, X, Save, ArrowLeft, Building2, Phone, Mail, DatabaseBackup, Trash2
} from "lucide-react";

type Product = {
  id: number; code: string; barcode: string | null; name: string; category: string;
  brand: string | null; application: string | null; location: string | null;
  salePriceCents: number; quantity: number; minimumStock: number;
};
type CatalogEntry = {id:number;name:string;active:boolean};
type Supplier = {id:number;name:string;contact:string|null;phone:string|null;email:string|null;notes:string|null;active:boolean};
type Sale = {id:number; totalCents:number; itemCount:number; status:string; createdAt:string;};
type CartItem = {productId:number; quantity:number};
type StockMovement = { id:number; productId:number; productName:string; productCode:string; movementType:string; quantity:number; previousQuantity:number; newQuantity:number; reason:string; createdAt:string; };
type ProductForm = {
  code: string; barcode: string; name: string; category: string; brand: string;
  application: string; location: string; price: string; quantity: string; minimumStock: string;
};
const emptyForm = (): ProductForm => ({
  code: "", barcode: "", name: "", category: "Peças de motor", brand: "",
  application: "", location: "", price: "", quantity: "0", minimumStock: "1"
});
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const defaultCategories = ["Peças de motor", "Freios", "Transmissão", "Elétrica", "Pneus e câmaras", "Filtros e lubrificantes", "Suspensão", "Carroceria", "Acessórios", "Ferramentas", "Outros"];
const menu = [
  { label: "Visão geral", icon: LayoutDashboard }, { label: "Consulta rápida", icon: Search },
  { label: "Produtos", icon: Package }, { label: "Estoque", icon: Boxes },
  { label: "Movimentações", icon: Activity }, { label: "Vendas", icon: ShoppingCart },
  { label: "Categorias", icon: ClipboardList }, { label: "Fornecedores", icon: Truck },
  { label: "Relatórios", icon: ChartNoAxesCombined }, { label: "Configurações", icon: Settings },
];

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dark, setDark] = useState(false);
  const [active, setActive] = useState("Visão geral");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [stockProduct, setStockProduct] = useState("");
  const [stockType, setStockType] = useState("entrada");
  const [stockQuantity, setStockQuantity] = useState("1");
  const [stockReason, setStockReason] = useState("");
  const [stockSaving, setStockSaving] = useState(false);
  const [sales, setSales] = useState<Sale[]>([]);
  const [categories,setCategories]=useState<CatalogEntry[]>([]);
  const [suppliers,setSuppliers]=useState<Supplier[]>([]);
  const [backupPath,setBackupPath]=useState("");
  const [shopName,setShopName]=useState(()=>localStorage.getItem("motostock-shop-name")||"Minha oficina");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [saleSearch, setSaleSearch] = useState("");
  const [saleSaving, setSaleSaving] = useState(false);

  async function loadProducts() {
    try {
      setError("");
      const rows = await invoke<Product[]>("list_products");
      setProducts(rows);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }
  async function loadCategories(){try{setCategories(await invoke<CatalogEntry[]>("list_categories"));}catch(e){setError(String(e));}}
  async function loadSuppliers(){try{setSuppliers(await invoke<Supplier[]>("list_suppliers"));}catch(e){setError(String(e));}}
  async function loadSales() {
    try { const rows = await invoke<Sale[]>("list_sales", { limit: 300 }); setSales(rows); }
    catch(e) { setError(String(e)); }
  }
  async function loadMovements() {
    try { const rows = await invoke<StockMovement[]>("list_stock_movements", { limit: 300 }); setMovements(rows); }
    catch (e) { setError(String(e)); }
  }
  useEffect(() => { void loadProducts(); void loadMovements(); void loadSales(); void loadCategories(); void loadSuppliers(); }, []);

  const lowStock = products.filter(p => p.quantity <= p.minimumStock);
  const inventoryValue = products.reduce((sum, p) => sum + p.salePriceCents * p.quantity, 0);
  const filtered = useMemo(() => products.filter(p =>
    [p.name, p.code, p.barcode ?? "", p.brand ?? "", p.category].some(v => v.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  ), [products, query]);

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm(), code: `P-${String(Date.now()).slice(-7)}` });
    setFormOpen(true);
    setError(""); setNotice("");
  }
  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      code: product.code, barcode: product.barcode ?? "", name: product.name,
      category: product.category, brand: product.brand ?? "", application: product.application ?? "",
      location: product.location ?? "", price: (product.salePriceCents / 100).toFixed(2).replace(".", ","),
      quantity: String(product.quantity), minimumStock: String(product.minimumStock)
    });
    setFormOpen(true); setError(""); setNotice("");
  }
  function updateField<K extends keyof ProductForm>(key: K, value: ProductForm[K]) {
    setForm(current => ({ ...current, [key]: value }));
  }
  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    const priceNumber = Number(form.price.trim().replace(",", "."));
    const quantity = Number(form.quantity);
    const minimumStock = Number(form.minimumStock);
    if (!form.code.trim() || !form.name.trim() || !form.category || !Number.isFinite(priceNumber) || priceNumber < 0 ||
        !Number.isInteger(minimumStock) || minimumStock < 0 ||
        (!editing && (!Number.isInteger(quantity) || quantity < 0))) {
      setError("Confira os campos obrigatórios, preço e quantidades.");
      return;
    }
    setSaving(true); setError("");
    const payload = {
      code: form.code.trim(), barcode: form.barcode.trim() || null, name: form.name.trim(),
      category: form.category, brand: form.brand.trim() || null,
      application: form.application.trim() || null, location: form.location.trim() || null,
      salePriceCents: Math.round(priceNumber * 100), minimumStock
    };
    try {
      if (editing) {
        await invoke("update_product", { id: editing.id, ...payload });
        setNotice("Produto atualizado. A quantidade em estoque foi preservada.");
      } else {
        await invoke("create_product", { ...payload, quantity });
        setNotice("Produto cadastrado com sucesso.");
      }
      setFormOpen(false); setEditing(null); await loadProducts();
    } catch (e) { setError(String(e)); }
    finally { setSaving(false); }
  }
  const cartLines = cart.map(line => ({...line, product:products.find(p=>p.id===line.productId)})).filter((line): line is CartItem & {product:Product} => Boolean(line.product));
  const cartTotal = cartLines.reduce((sum,line)=>sum+line.product.salePriceCents*line.quantity,0);
  function addToCart(product:Product) {
    setCart(current => {
      const existing=current.find(line=>line.productId===product.id);
      if(existing) return current.map(line=>line.productId===product.id?{...line,quantity:Math.min(line.quantity+1,product.quantity)}:line);
      return product.quantity>0?[...current,{productId:product.id,quantity:1}]:current;
    });
    setSaleSearch("");
  }
  async function finishSale() {
    if(!cart.length) return;
    setSaleSaving(true); setError(""); setNotice("");
    try {
      const id=await invoke<number>("create_sale",{items:cart.map(line=>({productId:line.productId,quantity:line.quantity}))});
      setNotice(`Venda #${id} concluída. Estoque atualizado.`);
      setCart([]); setSaleSearch("");
      await loadProducts(); await loadMovements(); await loadSales();
    } catch(e) { setError(String(e)); }
    finally { setSaleSaving(false); }
  }
  async function saveStockMovement(event: FormEvent) {
    event.preventDefault();
    const qty = Number(stockQuantity);
    if (!stockProduct || !stockReason.trim() || !Number.isInteger(qty) || qty < 0 || (stockType !== "ajuste" && qty === 0)) {
      setError("Selecione o produto, informe uma quantidade válida e descreva o motivo."); return;
    }
    setStockSaving(true); setError(""); setNotice("");
    try {
      const balance = await invoke<number>("adjust_stock", { productId:Number(stockProduct), movementType:stockType, quantity:qty, reason:stockReason.trim() });
      setNotice(`Estoque atualizado. Novo saldo: ${balance} unidade(s).`);
      setStockReason(""); setStockQuantity("1");
      await loadProducts(); await loadMovements();
    } catch(e) { setError(String(e)); }
    finally { setStockSaving(false); }
  }
  async function archiveProduct(product: Product) {
    if (!window.confirm(`Arquivar "${product.name}"? O histórico será preservado e o item deixará de aparecer no catálogo ativo.`)) return;
    try {
      await invoke("deactivate_product", { id: product.id });
      setNotice("Produto arquivado. O registro permanece no banco.");
      await loadProducts();
    } catch (e) { setError(String(e)); }
  }

  const isProducts = active === "Produtos";
  const isStock = active === "Estoque";
  const isMovements = active === "Movimentações";
  const isSales = active === "Vendas";
  const isReports = active === "Relatórios";
  const isCategories = active === "Categorias";
  const isSuppliers = active === "Fornecedores";
  const isSettings = active === "Configurações";
  return <div className={dark ? "app dark" : "app"}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Bike size={23}/></div><div><strong>MotoStock</strong><span>PDV • OFICINA</span></div></div>
      <div className="workspace"><span className="status-dot"/><span>Estoque local</span><span className="offline">OFFLINE</span></div>
      <div className="nav-label">MENU PRINCIPAL</div>
      <nav>{menu.map(({label, icon: Icon}) => <button key={label} className={active === label ? "nav-item selected" : "nav-item"} onClick={() => { setActive(label); setFormOpen(false); }}><Icon size={18}/><span>{label}</span>{label === "Produtos" && <span className="nav-count">{products.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><Wrench size={18}/><strong>Feito para sua oficina</strong><span>Controle simples, sem complicação.</span></div><span className="version">MotoStock PDV · v0.1.0</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="breadcrumb">MotoStock / </span><strong>{formOpen ? (editing ? "Editar produto" : "Novo produto") : active}</strong></div><div className="top-actions"><span className="connection"><i/> Banco local</span><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Alternar tema">◐</button><div className="avatar">MS</div></div></header>
      <section className="content">
        {error && <div className="notice error"><AlertTriangle size={18}/><span>{error}</span><button className="notice-close" onClick={() => setError("")}><X size={15}/></button></div>}
        {notice && <div className="notice success"><Activity size={18}/><span>{notice}</span><button className="notice-close" onClick={() => setNotice("")}><X size={15}/></button></div>}
        {formOpen ? <ProductEditor categories={categories} form={form} editing={editing} saving={saving} onChange={updateField} onSubmit={saveProduct} onCancel={() => {setFormOpen(false);setEditing(null);}} /> :
        isStock ? <StockPage products={products} movements={movements} productId={stockProduct} setProductId={setStockProduct} type={stockType} setType={setStockType} quantity={stockQuantity} setQuantity={setStockQuantity} reason={stockReason} setReason={setStockReason} saving={stockSaving} onSubmit={saveStockMovement} /> :
        isMovements ? <MovementsPage movements={movements} /> :
        isReports ? <ReportsPage products={products} sales={sales} movements={movements} /> :
        isCategories ? <CategoriesPage categories={categories} onReload={loadCategories} onError={setError} onNotice={setNotice}/> :
        isSuppliers ? <SuppliersPage suppliers={suppliers} onReload={loadSuppliers} onError={setError} onNotice={setNotice}/> :
        isSettings ? <SettingsPage shopName={shopName} setShopName={setShopName} backupPath={backupPath} setBackupPath={setBackupPath} onError={setError} onNotice={setNotice}/> :
        isSales ? <SalesPage products={products} sales={sales} cart={cartLines} search={saleSearch} setSearch={setSaleSearch} onAdd={addToCart} onQuantity={(id,q)=>setCart(current=>current.map(line=>line.productId===id?{...line,quantity:q}:line).filter(line=>line.quantity>0))} onRemove={id=>setCart(current=>current.filter(line=>line.productId!==id))} total={cartTotal} saving={saleSaving} onFinish={finishSale} /> :
        isProducts ? <section>
          <div className="page-heading"><div><span className="eyebrow">CATÁLOGO DA OFICINA</span><h1>Produtos</h1><p>Cadastre e organize peças, componentes e acessórios.</p></div><button className="primary" onClick={openCreate}><Plus size={17}/> Novo produto</button></div>
          <div className="panel catalog-panel">
            <div className="catalog-toolbar"><div className="search-box catalog-search"><Search size={17}/><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, código, marca ou código de barras..."/><Barcode size={19}/></div><span className="result-count">{filtered.length} de {products.length} produtos</span></div>
            {loading ? <div className="empty">Carregando catálogo...</div> : filtered.length === 0 ? <div className="empty"><Package size={30}/><strong>{query ? "Nenhum resultado encontrado" : "Seu catálogo ainda está vazio"}</strong><span>{query ? "Tente outro nome, código ou marca." : "Cadastre o primeiro produto para começar."}</span>{!query && <button className="primary" onClick={openCreate}><Plus size={16}/> Cadastrar produto</button>}</div> :
              <div className="table-wrap"><table className="catalog-table"><thead><tr><th>PRODUTO</th><th>CÓDIGO</th><th>CÓD. BARRAS</th><th>PREÇO</th><th>ESTOQUE</th><th></th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}>
                <td><strong>{p.name}</strong><small>{[p.brand,p.application].filter(Boolean).join(" • ") || p.category}</small></td><td>{p.code}</td><td>{p.barcode || "—"}</td><td className="price-cell">{money(p.salePriceCents)}</td><td><span className={p.quantity <= p.minimumStock ? "stock low" : "stock"}>{p.quantity} un.</span></td>
                <td><div className="row-actions"><button title="Editar produto" onClick={()=>openEdit(p)}><Pencil size={15}/></button><button title="Arquivar produto" onClick={()=>void archiveProduct(p)}><Archive size={15}/></button></div></td>
              </tr>)}</tbody></table></div>}
          </div>
        </section> :
        active === "Visão geral" ? <Dashboard products={products} lowStock={lowStock.length} inventoryValue={inventoryValue} loading={loading} sales={sales} movements={movements} onProducts={()=>setActive("Produtos")} onCreate={openCreate} query={query} setQuery={setQuery} filtered={filtered} /> :
        <div className="coming-soon panel"><div className="shortcut-icon"><Wrench size={22}/></div><h2>{active}</h2><p>Este módulo será implementado na próxima etapa do MotoStock PDV.</p><button className="text-button" onClick={()=>setActive("Visão geral")}><ArrowLeft size={14}/> Voltar ao painel</button></div>}
        <footer>© 2026 MotoStock PDV <span>Controle local • Seus dados ficam no seu computador</span></footer>
      </section>
    </main>
  </div>;
}



function CategoriesPage({categories,onReload,onError,onNotice}:{categories:CatalogEntry[];onReload:()=>Promise<void>;onError:(v:string)=>void;onNotice:(v:string)=>void}){
 const [name,setName]=useState("");const [editing,setEditing]=useState<number|null>(null);const [saving,setSaving]=useState(false);
 async function save(e:FormEvent){e.preventDefault();setSaving(true);onError("");try{await invoke("save_category",{id:editing,name});setName("");setEditing(null);await onReload();onNotice("Categoria salva com sucesso.");}catch(err){onError(String(err));}finally{setSaving(false)}}
 async function archive(id:number){if(!window.confirm("Arquivar esta categoria?"))return;try{await invoke("deactivate_category",{id});await onReload();onNotice("Categoria arquivada.");}catch(e){onError(String(e));}}
 return <section><div className="page-heading"><div><span className="eyebrow">ORGANIZAÇÃO DO CATÁLOGO</span><h1>Categorias</h1><p>Organize as peças por grupos e facilite as consultas.</p></div></div><div className="management-grid"><form className="panel management-form" onSubmit={save}><div className="panel-heading"><div><h2>{editing?"Editar categoria":"Nova categoria"}</h2><p>Use nomes simples e fáceis de localizar.</p></div><ClipboardList size={20}/></div><label>Nome da categoria<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Óleo e filtros"/></label><div className="management-actions"><button type="button" className="secondary" onClick={()=>{setEditing(null);setName("")}}>Limpar</button><button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar categoria"}</button></div></form><section className="panel"><div className="panel-heading"><div><h2>Categorias ativas</h2><p>{categories.length} cadastradas</p></div></div>{categories.length===0?<div className="empty compact">Nenhuma categoria cadastrada.</div>:<div className="management-list">{categories.map(c=><div className="management-row" key={c.id}><span className="management-icon"><Package size={17}/></span><strong>{c.name}</strong><button title="Editar" onClick={()=>{setEditing(c.id);setName(c.name)}}><Pencil size={15}/></button><button title="Arquivar" onClick={()=>void archive(c.id)}><Archive size={15}/></button></div>)}</div>}</section></div></section>
}
function SuppliersPage({suppliers,onReload,onError,onNotice}:{suppliers:Supplier[];onReload:()=>Promise<void>;onError:(v:string)=>void;onNotice:(v:string)=>void}){
 const blank=()=>({name:"",contact:"",phone:"",email:"",notes:""});const [form,setForm]=useState(blank);const [editing,setEditing]=useState<number|null>(null);const [saving,setSaving]=useState(false);
 function field(k:keyof ReturnType<typeof blank>,v:string){setForm(p=>({...p,[k]:v}))}
 async function save(e:FormEvent){e.preventDefault();setSaving(true);onError("");try{await invoke("save_supplier",{id:editing,name:form.name,contact:form.contact||null,phone:form.phone||null,email:form.email||null,notes:form.notes||null});setForm(blank());setEditing(null);await onReload();onNotice("Fornecedor salvo com sucesso.");}catch(err){onError(String(err));}finally{setSaving(false)}}
 async function archive(id:number){if(!window.confirm("Arquivar este fornecedor?"))return;try{await invoke("deactivate_supplier",{id});await onReload();onNotice("Fornecedor arquivado.");}catch(e){onError(String(e));}}
 return <section><div className="page-heading"><div><span className="eyebrow">REDE DE FORNECIMENTO</span><h1>Fornecedores</h1><p>Mantenha os contatos de quem abastece sua oficina.</p></div></div><div className="management-grid"><form className="panel management-form" onSubmit={save}><div className="panel-heading"><div><h2>{editing?"Editar fornecedor":"Novo fornecedor"}</h2><p>Cadastre os dados comerciais e de contato.</p></div><Truck size={20}/></div><label>Nome / empresa *<input required value={form.name} onChange={e=>field("name",e.target.value)} placeholder="Ex.: Distribuidora de peças"/></label><label>Contato<input value={form.contact} onChange={e=>field("contact",e.target.value)} placeholder="Nome do vendedor"/></label><label>Telefone<input value={form.phone} onChange={e=>field("phone",e.target.value)} placeholder="(00) 00000-0000"/></label><label>E-mail<input type="email" value={form.email} onChange={e=>field("email",e.target.value)} placeholder="vendas@empresa.com"/></label><label>Observações<textarea value={form.notes} onChange={e=>field("notes",e.target.value)} rows={3} placeholder="Prazo, condições, catálogo..."/></label><div className="management-actions"><button type="button" className="secondary" onClick={()=>{setForm(blank());setEditing(null)}}>Limpar</button><button className="primary" disabled={saving}>{saving?"Salvando...":"Salvar fornecedor"}</button></div></form><section className="panel"><div className="panel-heading"><div><h2>Fornecedores ativos</h2><p>{suppliers.length} cadastrados</p></div></div>{suppliers.length===0?<div className="empty compact">Nenhum fornecedor cadastrado.</div>:<div className="supplier-list">{suppliers.map(s=><article className="supplier-card" key={s.id}><div className="supplier-head"><span className="management-icon"><Building2 size={18}/></span><strong>{s.name}</strong><div><button title="Editar" onClick={()=>{setEditing(s.id);setForm({name:s.name,contact:s.contact||"",phone:s.phone||"",email:s.email||"",notes:s.notes||""})}}><Pencil size={15}/></button><button title="Arquivar" onClick={()=>void archive(s.id)}><Archive size={15}/></button></div></div>{s.contact&&<small>{s.contact}</small>}{s.phone&&<small><Phone size={12}/> {s.phone}</small>}{s.email&&<small><Mail size={12}/> {s.email}</small>}{s.notes&&<p>{s.notes}</p>}</article>)}</div>}</section></div></section>
}
function SettingsPage({shopName,setShopName,backupPath,setBackupPath,onError,onNotice}:{shopName:string;setShopName:(v:string)=>void;backupPath:string;setBackupPath:(v:string)=>void;onError:(v:string)=>void;onNotice:(v:string)=>void}){
 const [draft,setDraft]=useState(shopName);const [busy,setBusy]=useState(false);
 async function backup(){setBusy(true);onError("");try{const path=await invoke<string>("create_backup");setBackupPath(path);onNotice("Cópia de segurança criada.");}catch(e){onError(String(e));}finally{setBusy(false)}}
 function save(e:FormEvent){e.preventDefault();const value=draft.trim()||"Minha oficina";setShopName(value);localStorage.setItem("motostock-shop-name",value);onNotice("Nome da oficina salvo neste computador.");}
 return <section><div className="page-heading"><div><span className="eyebrow">PREFERÊNCIAS DO SISTEMA</span><h1>Configurações</h1><p>Personalize a identificação e cuide dos dados locais.</p></div></div><div className="settings-grid"><form className="panel management-form" onSubmit={save}><div className="panel-heading"><div><h2>Identificação da oficina</h2><p>Nome exibido nesta instalação.</p></div><Wrench size={20}/></div><label>Nome da oficina<input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Minha oficina"/></label><button className="primary">Salvar identificação</button><p className="settings-note">Essa identificação fica salva no navegador deste computador.</p></form><section className="panel management-form"><div className="panel-heading"><div><h2>Cópia de segurança</h2><p>Gere uma cópia do banco de dados local.</p></div><DatabaseBackup size={20}/></div><p className="settings-note">A cópia será criada na pasta de dados do MotoStock, dentro da subpasta <b>backups</b>. Copie esse arquivo para outro dispositivo ou armazenamento externo.</p><button className="primary" type="button" disabled={busy} onClick={()=>void backup()}><DatabaseBackup size={16}/>{busy?"Criando cópia...":"Criar backup agora"}</button>{backupPath&&<div className="backup-path"><strong>Último backup</strong><code>{backupPath}</code></div>}<p className="settings-note">A restauração ainda não está disponível nesta versão. Não substitua o banco em uso manualmente com o aplicativo aberto.</p></section></div></section>
}

function formatDate(value:string) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", year:"2-digit", hour:"2-digit", minute:"2-digit" });
}
function movementLabel(type:string) {
  return type==="entrada" ? "Entrada" : type==="saida" ? "Saída" : "Ajuste";
}
function ReportsPage({products,sales,movements}:{products:Product[];sales:Sale[];movements:StockMovement[]}) {
  const [period,setPeriod]=useState("30");
  const cutoff=period==="all"?0:Date.now()-Number(period)*24*60*60*1000;
  const inPeriod=sales.filter(s=>{const d=new Date(s.createdAt.includes("T")?s.createdAt:s.createdAt.replace(" ","T")+"Z").getTime();return Number.isFinite(d)&&d>=cutoff;});
  const revenue=inPeriod.reduce((sum,s)=>sum+s.totalCents,0);
  const units=inPeriod.reduce((sum,s)=>sum+s.itemCount,0);
  const average=inPeriod.length?Math.round(revenue/inPeriod.length):0;
  const low=products.filter(p=>p.quantity<=p.minimumStock);
  const zero=products.filter(p=>p.quantity===0);
  const movementCounts=movements.reduce((acc,m)=>{acc[m.movementType]=(acc[m.movementType]||0)+1;return acc;},{ } as Record<string,number>);
  const maxSale=Math.max(1,...inPeriod.map(s=>s.totalCents));
  return <section>
    <div className="page-heading"><div><span className="eyebrow">DESEMPENHO DA OFICINA</span><h1>Relatórios</h1><p>Acompanhe vendas e situação do estoque com os registros disponíveis.</p></div><select className="period-select" value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="all">Todo o período carregado</option></select></div>
    <div className="report-stats">
      <article className="stat-card"><div className="stat-top"><span>Faturamento no período</span><span className="stat-icon green"><ChartNoAxesCombined size={18}/></span></div><strong>{money(revenue)}</strong><small>Soma das vendas concluídas</small></article>
      <article className="stat-card"><div className="stat-top"><span>Vendas</span><span className="stat-icon blue"><ShoppingCart size={18}/></span></div><strong>{inPeriod.length}</strong><small>Transações registradas</small></article>
      <article className="stat-card"><div className="stat-top"><span>Unidades vendidas</span><span className="stat-icon violet"><Package size={18}/></span></div><strong>{units}</strong><small>Quantidade total nas vendas</small></article>
      <article className="stat-card"><div className="stat-top"><span>Ticket médio</span><span className="stat-icon amber"><Activity size={18}/></span></div><strong>{money(average)}</strong><small>Faturamento dividido por vendas</small></article>
    </div>
    <div className="report-grid">
      <section className="panel"><div className="panel-heading"><div><h2>Vendas recentes</h2><p>Comparativo das vendas carregadas no período</p></div></div>{inPeriod.length===0?<div className="empty compact-empty">Não há vendas nesse período.</div>:<div className="bar-list">{inPeriod.slice(0,12).map(s=><div className="bar-row" key={s.id}><div className="bar-label"><span>Venda #{s.id}</span><b>{money(s.totalCents)}</b></div><div className="bar-track"><i style={{width:`${Math.max(3,s.totalCents/maxSale*100)}%`}}/></div><small>{formatDate(s.createdAt)}</small></div>)}</div>}</section>
      <section className="panel"><div className="panel-heading"><div><h2>Situação do estoque</h2><p>Resumo dos produtos ativos</p></div></div><div className="inventory-report"><div><span>Produtos ativos</span><strong>{products.length}</strong></div><div><span>Estoque baixo</span><strong className="warning-text">{low.length}</strong></div><div><span>Sem estoque</span><strong className="danger-text">{zero.length}</strong></div><div><span>Movimentações carregadas</span><strong>{movements.length}</strong></div></div><div className="movement-breakdown"><span>Entradas <b>{movementCounts.entrada||0}</b></span><span>Saídas <b>{movementCounts.saida||0}</b></span><span>Ajustes <b>{movementCounts.ajuste||0}</b></span></div></section>
    </div>
    <section className="panel report-sales-table"><div className="panel-heading"><div><h2>Histórico de vendas</h2><p>Até {inPeriod.length} vendas no recorte atual</p></div></div>{inPeriod.length===0?<div className="empty compact-empty">Nenhum registro para exibir.</div>:<div className="table-wrap"><table><thead><tr><th>VENDA</th><th>DATA</th><th>UNIDADES</th><th>STATUS</th><th>TOTAL</th></tr></thead><tbody>{inPeriod.map(s=><tr key={s.id}><td><strong>#{s.id}</strong></td><td>{formatDate(s.createdAt)}</td><td>{s.itemCount}</td><td><span className="stock">{s.status}</span></td><td className="price-cell">{money(s.totalCents)}</td></tr>)}</tbody></table></div>}</section>
    <p className="report-footnote">Os números consideram apenas os registros carregados pelo sistema (até 300 vendas e 300 movimentações). Faturamento é o total registrado nas vendas; não representa lucro, pois o custo das peças ainda não é controlado.</p>
  </section>;
}

function ProductEditor({categories,form, editing, saving, onChange, onSubmit, onCancel}: {
  categories:CatalogEntry[]; form: ProductForm; editing: Product | null; saving: boolean;
  onChange: <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => void;
  onSubmit: (event: FormEvent) => void; onCancel: () => void;
}) {
  return <section className="editor-page">
    <div className="page-heading"><div><span className="eyebrow">CATÁLOGO DA OFICINA</span><h1>{editing ? "Editar produto" : "Novo produto"}</h1><p>{editing ? "Atualize as informações sem alterar o saldo do estoque." : "Preencha os dados para adicionar um item ao catálogo."}</p></div><button className="secondary" onClick={onCancel}><ArrowLeft size={16}/> Voltar</button></div>
    <form className="panel product-form" onSubmit={onSubmit}>
      <div className="form-section-title"><Package size={18}/><div><strong>Informações do produto</strong><span>Identificação e aplicação da peça</span></div></div>
      <div className="form-grid">
        <label>Código interno *<input required value={form.code} onChange={e=>onChange("code",e.target.value)} placeholder="Ex.: P-0000123"/></label>
        <label>Código de barras<input value={form.barcode} onChange={e=>onChange("barcode",e.target.value)} placeholder="EAN/GTIN (opcional)"/></label>
        <label className="field-wide">Nome do produto *<input required value={form.name} onChange={e=>onChange("name",e.target.value)} placeholder="Ex.: Pastilha de freio dianteira"/></label>
        <label>Categoria *<select required value={form.category} onChange={e=>onChange("category",e.target.value)}>{(categories.length?categories.map(c=>c.name):defaultCategories).map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Marca<input value={form.brand} onChange={e=>onChange("brand",e.target.value)} placeholder="Ex.: Cobreq, NGK, Magnetron"/></label>
        <label>Aplicação / modelo<input value={form.application} onChange={e=>onChange("application",e.target.value)} placeholder="Ex.: CG 160, Fazer 250"/></label>
        <label>Localização<input value={form.location} onChange={e=>onChange("location",e.target.value)} placeholder="Ex.: Prateleira A2"/></label>
      </div>
      <div className="form-section-title separated"><Boxes size={18}/><div><strong>Preço e estoque</strong><span>Valores em reais e quantidades em unidades</span></div></div>
      <div className="form-grid">
        <label>Preço de venda (R$) *<input required inputMode="decimal" value={form.price} onChange={e=>onChange("price",e.target.value)} placeholder="0,00"/></label>
        {!editing && <label>Quantidade inicial *<input required type="number" min="0" step="1" value={form.quantity} onChange={e=>onChange("quantity",e.target.value)}/></label>}
        {editing && <div className="readonly-stock"><span>Estoque atual</span><strong>{editing.quantity} unidades</strong><small>Alterações de saldo serão feitas no módulo Estoque.</small></div>}
        <label>Estoque mínimo *<input required type="number" min="0" step="1" value={form.minimumStock} onChange={e=>onChange("minimumStock",e.target.value)}/></label>
      </div>
      <div className="form-footer"><span>* Campos obrigatórios</span><div><button type="button" className="secondary" onClick={onCancel}>Cancelar</button><button type="submit" className="primary" disabled={saving}><Save size={16}/>{saving ? "Salvando..." : editing ? "Salvar alterações" : "Cadastrar produto"}</button></div></div>
    </form>
  </section>;
}

function Dashboard({products,lowStock,inventoryValue,loading,sales,movements,onProducts,onCreate,query,setQuery,filtered}: {
  products: Product[]; lowStock: number; inventoryValue: number; loading: boolean; sales: Sale[]; movements: StockMovement[];
  onProducts:()=>void; onCreate:()=>void; query:string; setQuery:(v:string)=>void; filtered:Product[];
}) {
  return <>
    <div className="page-heading"><div><span className="eyebrow">PAINEL DA OFICINA</span><h1>Visão geral</h1><p>Acompanhe seu estoque e tenha tudo sob controle.</p></div><button className="primary" onClick={onCreate}><Plus size={17}/> Novo produto</button></div>
    <div className="stats-grid">
      <article className="stat-card"><div className="stat-top"><span>Vendas registradas</span><span className="stat-icon green"><ShoppingCart size={18}/></span></div><strong>{loading?"—":sales.length}</strong><small>Últimas vendas carregadas</small></article>
      <article className="stat-card"><div className="stat-top"><span>Produtos cadastrados</span><span className="stat-icon green"><Package size={18}/></span></div><strong>{loading?"—":products.length}</strong><small>Itens ativos no catálogo</small></article>
      <article className="stat-card"><div className="stat-top"><span>Valor potencial do estoque</span><span className="stat-icon blue"><ChartNoAxesCombined size={18}/></span></div><strong>{loading?"—":money(inventoryValue)}</strong><small>Baseado no preço de venda</small></article>
      <article className="stat-card"><div className="stat-top"><span>Estoque baixo</span><span className="stat-icon amber"><AlertTriangle size={18}/></span></div><strong>{loading?"—":lowStock}</strong><small>Produtos no mínimo ou abaixo</small></article>
      <article className="stat-card"><div className="stat-top"><span>Unidades em estoque</span><span className="stat-icon violet"><Boxes size={18}/></span></div><strong>{loading?"—":products.reduce((s,p)=>s+p.quantity,0)}</strong><small>Total de unidades cadastradas</small></article>
    </div>
    <div className="section-grid">
      <section className="panel product-panel"><div className="panel-heading"><div><h2>Produtos</h2><p>Consulte os itens cadastrados</p></div><button className="text-button" onClick={onProducts}>Ver todos →</button></div><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, código ou código de barras..."/><Barcode size={19}/></div>
        {loading?<div className="empty">Carregando produtos...</div>:filtered.length===0?<div className="empty"><Package size={28}/><strong>Nenhum produto por aqui ainda</strong><span>Cadastre suas peças para começar a controlar o estoque.</span><button className="primary" onClick={onCreate}><Plus size={16}/> Cadastrar primeiro produto</button></div>:<div className="table-wrap"><table><thead><tr><th>PRODUTO</th><th>CÓDIGO</th><th>PREÇO DE VENDA</th><th>ESTOQUE</th></tr></thead><tbody>{filtered.slice(0,6).map(p=><tr key={p.id}><td><strong>{p.name}</strong><small>{p.brand||p.category}</small></td><td>{p.code}</td><td>{money(p.salePriceCents)}</td><td><span className={p.quantity<=p.minimumStock?"stock low":"stock"}>{p.quantity} un.</span></td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel side-panel"><div className="panel-heading"><div><h2>Atalhos</h2><p>Ações frequentes</p></div></div><button className="shortcut" onClick={()=>onProducts()}><span className="shortcut-icon"><Search size={18}/></span><span><strong>Consultar produtos</strong><small>Localize uma peça no catálogo</small></span><b>→</b></button><button className="shortcut" onClick={()=>onProducts()}><span className="shortcut-icon"><Boxes size={18}/></span><span><strong>Ver estoque</strong><small>Consulte quantidades atuais</small></span><b>→</b></button><button className="shortcut" onClick={onCreate}><span className="shortcut-icon"><Plus size={18}/></span><span><strong>Novo produto</strong><small>Adicione uma peça ao catálogo</small></span><b>→</b></button><div className="tip"><div><Activity size={17}/><strong>Dica do dia</strong></div><p>Leitores de código de barras USB funcionam como teclado: basta deixar o campo de busca selecionado para localizar uma peça.</p></div></section>
    </div>
  </>;
}


function StockPage({products,movements,productId,setProductId,type,setType,quantity,setQuantity,reason,setReason,saving,onSubmit}: {
  products:Product[]; movements:StockMovement[]; productId:string; setProductId:(v:string)=>void;
  type:string; setType:(v:string)=>void; quantity:string; setQuantity:(v:string)=>void;
  reason:string; setReason:(v:string)=>void; saving:boolean; onSubmit:(e:FormEvent)=>void;
}) {
  const selected=products.find(p=>p.id===Number(productId));
  const low=products.filter(p=>p.quantity<=p.minimumStock);
  return <section>
    <div className="page-heading"><div><span className="eyebrow">CONTROLE DE INVENTÁRIO</span><h1>Estoque</h1><p>Registre entradas, saídas e ajustes de saldo.</p></div><span className="result-count">{products.reduce((s,p)=>s+p.quantity,0)} unidades no total</span></div>
    <div className="stats-grid stock-stats">
      <article className="stat-card"><div className="stat-top"><span>Itens cadastrados</span><Package size={18}/></div><strong>{products.length}</strong><small>Produtos ativos</small></article>
      <article className="stat-card"><div className="stat-top"><span>Estoque baixo</span><AlertTriangle size={18}/></div><strong>{low.length}</strong><small>No mínimo ou abaixo</small></article>
      <article className="stat-card"><div className="stat-top"><span>Movimentações</span><Activity size={18}/></div><strong>{movements.length}</strong><small>Registros recentes</small></article>
      <article className="stat-card"><div className="stat-top"><span>Unidades</span><Boxes size={18}/></div><strong>{products.reduce((s,p)=>s+p.quantity,0)}</strong><small>Saldo atual</small></article>
    </div>
    <div className="section-grid stock-layout">
      <form className="panel stock-form" onSubmit={onSubmit}>
        <div className="panel-heading"><div><h2>Nova movimentação</h2><p>O saldo é atualizado junto com o histórico.</p></div><Boxes size={20}/></div>
        <label>Produto<select required value={productId} onChange={e=>setProductId(e.target.value)}><option value="">Selecione um produto</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.code}</option>)}</select></label>
        {selected && <div className="stock-current"><span>Saldo atual</span><strong>{selected.quantity} un.</strong><small>Mínimo: {selected.minimumStock} un.</small></div>}
        <label>Tipo de movimentação<select value={type} onChange={e=>setType(e.target.value)}><option value="entrada">Entrada de mercadoria</option><option value="saida">Saída / retirada</option><option value="ajuste">Ajuste de inventário</option></select></label>
        <label>{type==="ajuste"?"Novo saldo desejado":"Quantidade"}<input required type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} /></label>
        <label>Motivo / observação<input required value={reason} onChange={e=>setReason(e.target.value)} placeholder={type==="entrada"?"Ex.: Compra de fornecedor":"Ex.: Uso na oficina, perda, contagem física"}/></label>
        {type==="ajuste" && <p className="field-hint">No ajuste, informe o saldo final contado. O sistema registra a diferença no histórico.</p>}
        {type==="saida" && selected && Number(quantity)>selected.quantity && <p className="field-error">A quantidade excede o saldo disponível.</p>}
        <button className="primary stock-submit" disabled={saving || !products.length}><Activity size={16}/>{saving?"Registrando...":"Confirmar movimentação"}</button>
      </form>
      <section className="panel"><div className="panel-heading"><div><h2>Estoque baixo</h2><p>Itens que precisam de atenção</p></div><AlertTriangle size={19}/></div>
        {low.length===0?<div className="empty compact">Nenhum produto no nível mínimo.</div>:<div className="low-list">{low.map(p=><div className="low-row" key={p.id}><div><strong>{p.name}</strong><small>{p.code} · mínimo {p.minimumStock}</small></div><span className="stock low">{p.quantity} un.</span></div>)}</div>}
      </section>
    </div>
    <section className="panel recent-stock"><div className="panel-heading"><div><h2>Últimas movimentações</h2><p>Entradas, saídas e ajustes registrados</p></div><span className="result-count">{movements.length} registros</span></div><MovementTable movements={movements.slice(0,8)}/></section>
  </section>;
}
function MovementsPage({movements}:{movements:StockMovement[]}) {
  const [filter,setFilter]=useState("todas");
  const rows=movements.filter(m=>filter==="todas"||m.movementType===filter);
  return <section><div className="page-heading"><div><span className="eyebrow">HISTÓRICO DO ESTOQUE</span><h1>Movimentações</h1><p>Registro cronológico de todas as alterações de saldo.</p></div><span className="result-count">{rows.length} registros</span></div>
    <div className="panel"><div className="movement-toolbar"><div className="filter-pills">{[["todas","Todas"],["entrada","Entradas"],["saida","Saídas"],["ajuste","Ajustes"]].map(([v,l])=><button key={v} className={filter===v?"filter-pill active":"filter-pill"} onClick={()=>setFilter(v)}>{l}</button>)}</div></div><MovementTable movements={rows}/></div>
  </section>;
}
function MovementTable({movements}:{movements:StockMovement[]}) {
  if(!movements.length) return <div className="empty compact"><Activity size={25}/><strong>Nenhuma movimentação encontrada</strong><span>As entradas e saídas aparecerão aqui.</span></div>;
  return <div className="table-wrap"><table className="movement-table"><thead><tr><th>DATA</th><th>PRODUTO</th><th>TIPO</th><th>QUANTIDADE</th><th>ANTES</th><th>DEPOIS</th><th>MOTIVO</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Date(m.createdAt+"Z").toLocaleString("pt-BR")}</td><td><strong>{m.productName}</strong><small>{m.productCode}</small></td><td><span className={"movement-tag "+m.movementType}>{m.movementType==="entrada"?"Entrada":m.movementType==="saida"?"Saída":"Ajuste"}</span></td><td>{m.movementType==="saida"?"−":m.movementType==="entrada"?"+":"±"}{m.quantity}</td><td>{m.previousQuantity}</td><td><strong>{m.newQuantity}</strong></td><td className="reason-cell">{m.reason}</td></tr>)}</tbody></table></div>;
}


function SalesPage({products,sales,cart,search,setSearch,onAdd,onQuantity,onRemove,total,saving,onFinish}:{
 products:Product[]; sales:Sale[]; cart:(CartItem & {product:Product})[]; search:string; setSearch:(v:string)=>void;
 onAdd:(p:Product)=>void; onQuantity:(id:number,q:number)=>void; onRemove:(id:number)=>void;
 total:number; saving:boolean; onFinish:()=>void;
}) {
 const matches=search.trim()?products.filter(p=>[p.name,p.code,p.barcode??""].some(v=>v.toLowerCase().includes(search.toLowerCase()))).slice(0,8):[];
 return <section>
  <div className="page-heading"><div><span className="eyebrow">PONTO DE VENDA</span><h1>Vendas</h1><p>Monte o carrinho, confira os valores e finalize a venda.</p></div><span className="result-count">{sales.length} vendas registradas</span></div>
  <div className="sales-layout">
   <section className="panel sale-builder">
    <div className="panel-heading"><div><h2>Adicionar produtos</h2><p>Busque pelo nome, código interno ou código de barras.</p></div><Barcode size={20}/></div>
    <div className="search-box sale-search"><Search size={17}/><input autoComplete="off" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();const exact=products.find(p=>p.barcode===search.trim()||p.code.toLowerCase()===search.trim().toLowerCase()||p.name.toLowerCase()===search.trim().toLowerCase());if(exact&&exact.quantity>0)onAdd(exact);}}} placeholder="Digite ou escaneie o código de barras..."/><Barcode size={19}/></div>
    {matches.length>0&&<div className="sale-matches">{matches.map(p=><button key={p.id} className="sale-match" disabled={p.quantity<=0} onClick={()=>onAdd(p)}><span><strong>{p.name}</strong><small>{p.code}{p.barcode? " · "+p.barcode:""} · {p.quantity} disponíveis</small></span><b>{money(p.salePriceCents)}</b><Plus size={16}/></button>)}</div>}
    <div className="sale-cart-heading"><h2>Carrinho</h2><span>{cart.reduce((s,l)=>s+l.quantity,0)} unidade(s)</span></div>
    {cart.length===0?<div className="empty cart-empty"><ShoppingCart size={28}/><strong>Seu carrinho está vazio</strong><span>Pesquise um produto para começar uma venda.</span></div>:<div className="cart-lines">{cart.map(line=><div className="cart-line" key={line.productId}>
      <div className="cart-product"><strong>{line.product.name}</strong><small>{line.product.code} · {money(line.product.salePriceCents)} / un.</small></div>
      <div className="cart-qty"><button onClick={()=>onQuantity(line.productId,line.quantity-1)} aria-label="Diminuir">−</button><span>{line.quantity}</span><button disabled={line.quantity>=line.product.quantity} onClick={()=>onQuantity(line.productId,line.quantity+1)} aria-label="Aumentar">+</button></div>
      <strong className="cart-subtotal">{money(line.product.salePriceCents*line.quantity)}</strong>
      <button className="remove-line" onClick={()=>onRemove(line.productId)} aria-label="Remover produto"><X size={16}/></button>
    </div>)}</div>}
   </section>
   <aside className="panel sale-summary"><div className="panel-heading"><div><h2>Resumo da venda</h2><p>Confira antes de confirmar.</p></div><ShoppingCart size={19}/></div>
    <div className="summary-row"><span>Produtos</span><strong>{cart.length}</strong></div>
    <div className="summary-row"><span>Unidades</span><strong>{cart.reduce((s,l)=>s+l.quantity,0)}</strong></div>
    <div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div>
    <button className="primary finish-sale" disabled={!cart.length||saving} onClick={onFinish}>{saving?"Finalizando...":"Confirmar venda"}</button>
    <p className="sale-note">Ao confirmar, a venda fica registrada e o estoque é baixado automaticamente. Esta versão não processa pagamentos.</p>
   </aside>
  </div>
  <section className="panel sales-history"><div className="panel-heading"><div><h2>Histórico de vendas</h2><p>Vendas concluídas neste computador.</p></div><span className="result-count">{sales.length} registros</span></div>
   {!sales.length?<div className="empty compact">Nenhuma venda registrada ainda.</div>:<div className="table-wrap"><table className="sales-table"><thead><tr><th>VENDA</th><th>DATA</th><th>ITENS</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>{sales.map(s=><tr key={s.id}><td><strong>#{s.id}</strong></td><td>{new Date(s.createdAt+"Z").toLocaleString("pt-BR")}</td><td>{s.itemCount}</td><td className="price-cell">{money(s.totalCents)}</td><td><span className="movement-tag entrada">{s.status==="concluida"?"Concluída":s.status}</span></td></tr>)}</tbody></table></div>}
  </section>
 </section>;
}
