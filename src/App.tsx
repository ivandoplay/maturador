import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Activity, AlertTriangle, Barcode, Bike, Boxes, ChartNoAxesCombined, ClipboardList, LayoutDashboard, Package, Plus, Search, Settings, ShoppingCart, Truck, Wrench } from "lucide-react";

type Product = { id: number; code: string; name: string; category: string; brand: string | null; sale_price_cents: number; quantity: number; minimum_stock: number; barcode: string | null };
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const menu = [
  { label: "Visão geral", icon: LayoutDashboard },
  { label: "Consulta rápida", icon: Search },
  { label: "Produtos", icon: Package },
  { label: "Estoque", icon: Boxes },
  { label: "Movimentações", icon: Activity },
  { label: "Vendas", icon: ShoppingCart },
  { label: "Categorias", icon: ClipboardList },
  { label: "Fornecedores", icon: Truck },
  { label: "Relatórios", icon: ChartNoAxesCombined },
  { label: "Configurações", icon: Settings },
];

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dark, setDark] = useState(false);
  const [active, setActive] = useState("Visão geral");

  async function loadProducts() {
    try {
      setError("");
      const rows = await invoke<Product[]>("list_products");
      setProducts(rows);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProducts(); }, []);
  const lowStock = products.filter(p => p.quantity <= p.minimum_stock);
  const inventoryValue = products.reduce((sum, p) => sum + p.sale_price_cents * p.quantity, 0);
  const filtered = useMemo(() => products.filter(p => [p.name, p.code, p.barcode ?? ""].some(v => v.toLowerCase().includes(query.toLowerCase()))), [products, query]);

  return <div className={dark ? "app dark" : "app"}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Bike size={23}/></div><div><strong>MotoStock</strong><span>PDV • OFICINA</span></div></div>
      <div className="workspace"><span className="status-dot"/><span>Estoque local</span><span className="offline">OFFLINE</span></div>
      <div className="nav-label">MENU PRINCIPAL</div>
      <nav>{menu.map(({label, icon: Icon}) => <button key={label} className={active === label ? "nav-item selected" : "nav-item"} onClick={() => setActive(label)}><Icon size={18}/><span>{label}</span>{label === "Produtos" && <span className="nav-count">{products.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><Wrench size={18}/><strong>Feito para sua oficina</strong><span>Controle simples, sem complicação.</span></div><span className="version">MotoStock PDV · v0.1.0</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="breadcrumb">MotoStock / </span><strong>{active}</strong></div><div className="top-actions"><span className="connection"><i/> Banco local conectado</span><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Alternar tema">◐</button><div className="avatar">MS</div></div></header>
      <section className="content">
        <div className="page-heading"><div><span className="eyebrow">PAINEL DA OFICINA</span><h1>Visão geral</h1><p>Acompanhe seu estoque e tenha tudo sob controle.</p></div><button className="primary" onClick={() => setActive("Produtos")}><Plus size={17}/> Novo produto</button></div>
        {error && <div className="notice error"><AlertTriangle size={18}/><span>Não foi possível carregar o banco local: {error}. Execute o aplicativo pelo Tauri para conectar o banco.</span></div>}
        <div className="stats-grid">
          <article className="stat-card"><div className="stat-top"><span>Produtos cadastrados</span><span className="stat-icon green"><Package size={18}/></span></div><strong>{loading ? "—" : products.length}</strong><small>Itens ativos no catálogo</small></article>
          <article className="stat-card"><div className="stat-top"><span>Valor potencial do estoque</span><span className="stat-icon blue"><ChartNoAxesCombined size={18}/></span></div><strong>{loading ? "—" : money(inventoryValue)}</strong><small>Baseado no preço de venda</small></article>
          <article className="stat-card"><div className="stat-top"><span>Estoque baixo</span><span className="stat-icon amber"><AlertTriangle size={18}/></span></div><strong>{loading ? "—" : lowStock.length}</strong><small>Produtos no mínimo ou abaixo</small></article>
          <article className="stat-card"><div className="stat-top"><span>Unidades em estoque</span><span className="stat-icon violet"><Boxes size={18}/></span></div><strong>{loading ? "—" : products.reduce((s,p) => s + p.quantity, 0)}</strong><small>Total de unidades cadastradas</small></article>
        </div>
        <div className="section-grid">
          <section className="panel product-panel"><div className="panel-heading"><div><h2>Produtos</h2><p>Consulte os itens cadastrados</p></div><button className="text-button" onClick={() => setActive("Produtos")}>Ver todos →</button></div><div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nome, código ou código de barras..."/><Barcode size={19}/></div>
            {loading ? <div className="empty">Carregando produtos...</div> : filtered.length === 0 ? <div className="empty"><Package size={28}/><strong>Nenhum produto por aqui ainda</strong><span>Cadastre suas peças para começar a controlar o estoque.</span><button className="primary" onClick={() => setActive("Produtos")}><Plus size={16}/> Cadastrar primeiro produto</button></div> : <div className="table-wrap"><table><thead><tr><th>PRODUTO</th><th>CÓDIGO</th><th>PREÇO DE VENDA</th><th>ESTOQUE</th></tr></thead><tbody>{filtered.slice(0,6).map(p => <tr key={p.id}><td><strong>{p.name}</strong><small>{p.brand || p.category}</small></td><td>{p.code}</td><td>{money(p.sale_price_cents)}</td><td><span className={p.quantity <= p.minimum_stock ? "stock low" : "stock"}>{p.quantity} un.</span></td></tr>)}</tbody></table></div>}
          </section>
          <section className="panel side-panel"><div className="panel-heading"><div><h2>Atalhos</h2><p>Ações frequentes</p></div></div><button className="shortcut" onClick={() => setActive("Consulta rápida")}><span className="shortcut-icon"><Search size={18}/></span><span><strong>Consulta rápida</strong><small>Encontre uma peça pelo código</small></span><b>→</b></button><button className="shortcut" onClick={() => setActive("Estoque")}><span className="shortcut-icon"><Boxes size={18}/></span><span><strong>Movimentar estoque</strong><small>Registre entradas e saídas</small></span><b>→</b></button><button className="shortcut" onClick={() => setActive("Vendas")}><span className="shortcut-icon"><ShoppingCart size={18}/></span><span><strong>Registrar venda</strong><small>Inicie uma nova venda</small></span><b>→</b></button><div className="tip"><div><Activity size={17}/><strong>Dica do dia</strong></div><p>Use um leitor de código de barras USB para localizar produtos rapidamente. Ele funciona como um teclado.</p></div></section>
        </div>
        <footer>© 2026 MotoStock PDV <span>Controle local • Seus dados ficam no seu computador</span></footer>
      </section>
    </main>
  </div>;
}
