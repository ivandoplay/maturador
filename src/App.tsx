import { FormEvent, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Activity, AlertTriangle, Barcode, Bike, Boxes, ChartNoAxesCombined,
  ClipboardList, LayoutDashboard, Package, Plus, Search, Settings,
  ShoppingCart, Truck, Wrench, Pencil, Archive, X, Save, ArrowLeft
} from "lucide-react";

type Product = {
  id: number; code: string; barcode: string | null; name: string; category: string;
  brand: string | null; application: string | null; location: string | null;
  salePriceCents: number; quantity: number; minimumStock: number;
};
type ProductForm = {
  code: string; barcode: string; name: string; category: string; brand: string;
  application: string; location: string; price: string; quantity: string; minimumStock: string;
};
const emptyForm = (): ProductForm => ({
  code: "", barcode: "", name: "", category: "Peças de motor", brand: "",
  application: "", location: "", price: "", quantity: "0", minimumStock: "1"
});
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const categories = ["Peças de motor", "Freios", "Transmissão", "Elétrica", "Pneus e câmaras", "Filtros e lubrificantes", "Suspensão", "Carroceria", "Acessórios", "Ferramentas", "Outros"];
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

  async function loadProducts() {
    try {
      setError("");
      const rows = await invoke<Product[]>("list_products");
      setProducts(rows);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadProducts(); }, []);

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
  async function archiveProduct(product: Product) {
    if (!window.confirm(`Arquivar "${product.name}"? O histórico será preservado e o item deixará de aparecer no catálogo ativo.`)) return;
    try {
      await invoke("deactivate_product", { id: product.id });
      setNotice("Produto arquivado. O registro permanece no banco.");
      await loadProducts();
    } catch (e) { setError(String(e)); }
  }

  const isProducts = active === "Produtos";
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
        {formOpen ? <ProductEditor form={form} editing={editing} saving={saving} onChange={updateField} onSubmit={saveProduct} onCancel={() => {setFormOpen(false);setEditing(null);}} /> :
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
        active === "Visão geral" ? <Dashboard products={products} lowStock={lowStock.length} inventoryValue={inventoryValue} loading={loading} onProducts={()=>setActive("Produtos")} onCreate={openCreate} query={query} setQuery={setQuery} filtered={filtered} /> :
        <div className="coming-soon panel"><div className="shortcut-icon"><Wrench size={22}/></div><h2>{active}</h2><p>Este módulo será implementado na próxima etapa do MotoStock PDV.</p><button className="text-button" onClick={()=>setActive("Visão geral")}><ArrowLeft size={14}/> Voltar ao painel</button></div>}
        <footer>© 2026 MotoStock PDV <span>Controle local • Seus dados ficam no seu computador</span></footer>
      </section>
    </main>
  </div>;
}

function ProductEditor({form, editing, saving, onChange, onSubmit, onCancel}: {
  form: ProductForm; editing: Product | null; saving: boolean;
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
        <label>Categoria *<select required value={form.category} onChange={e=>onChange("category",e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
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

function Dashboard({products,lowStock,inventoryValue,loading,onProducts,onCreate,query,setQuery,filtered}: {
  products: Product[]; lowStock: number; inventoryValue: number; loading: boolean;
  onProducts:()=>void; onCreate:()=>void; query:string; setQuery:(v:string)=>void; filtered:Product[];
}) {
  return <>
    <div className="page-heading"><div><span className="eyebrow">PAINEL DA OFICINA</span><h1>Visão geral</h1><p>Acompanhe seu estoque e tenha tudo sob controle.</p></div><button className="primary" onClick={onCreate}><Plus size={17}/> Novo produto</button></div>
    <div className="stats-grid">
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
