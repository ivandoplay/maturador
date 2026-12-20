"use client";

import { useState } from "react";
import {
  Activity, Bell, BookOpen, ChevronDown, CircleHelp, Command, Gauge,
  LayoutDashboard, MessageCircle, Monitor, MoreHorizontal, Plus,
  Search, Settings2, ShieldCheck, Smartphone, Wifi, WifiOff
} from "lucide-react";

const initialSessions = [
  { id: "01", name: "Sessão principal", phone: "Número não conectado", status: "Desconectado", tone: "gray" },
  { id: "02", name: "Sessão secundária", phone: "Número não conectado", status: "Aguardando conexão", tone: "amber" },
  { id: "03", name: "Sessão de testes", phone: "Número não conectado", status: "Desconectado", tone: "gray" }
];

const navItems = [
  { label: "Visão geral", icon: LayoutDashboard, active: true },
  { label: "Sessões", icon: Smartphone },
  { label: "Caixa de entrada", icon: MessageCircle },
  { label: "Biblioteca", icon: BookOpen },
  { label: "Atividade e logs", icon: Activity }
];

export default function Home() {
  const [sessions] = useState(initialSessions);
  const [activeNav, setActiveNav] = useState("Visão geral");
  const [query, setQuery] = useState("");

  const filtered = sessions.filter((session) =>
    (session.name + session.phone + session.status).toLowerCase().includes(query.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[250px] flex-col border-r border-slate-200/80 bg-white px-5 py-6 lg:flex">
        <div className="flex items-center gap-3 px-1">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20"><Command size={21} /></div>
          <div><p className="text-[15px] font-bold tracking-tight">Maturador <span className="text-blue-600">OS</span></p><p className="text-[11px] text-slate-400">PAINEL LOCAL · v0.1</p></div>
        </div>
        <div className="mt-10">
          <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</p>
          <nav className="space-y-1">
            {navItems.map(({ label, icon: Icon }) => (
              <button key={label} onClick={() => setActiveNav(label)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${activeNav === label ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                <Icon size={17} strokeWidth={1.9} />{label}
              </button>
            ))}
          </nav>
        </div>
        <div className="mt-auto rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
          <div className="mb-2 flex items-center gap-2 text-blue-700"><ShieldCheck size={16} /><span className="text-xs font-semibold">Uso responsável</span></div>
          <p className="text-[11px] leading-relaxed text-slate-500">Gerencie suas próprias sessões e acompanhe o estado das conexões.</p>
        </div>
        <button onClick={() => setActiveNav("Configurações")} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-50"><Settings2 size={17} />Configurações</button>
      </aside>

      <section className="lg:pl-[250px]">
        <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl md:px-9">
          <div><p className="text-xs text-slate-400">Workspace / {activeNav}</p><h1 className="mt-0.5 text-lg font-bold tracking-tight">{activeNav}</h1></div>
          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:flex"><Monitor size={14} />Executando localmente</div>
            <button aria-label="Ajuda" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><CircleHelp size={18} /></button>
            <button aria-label="Notificações" className="relative rounded-xl p-2 text-slate-400 hover:bg-slate-100"><Bell size={18} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-blue-600" /></button>
            <div className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">IV</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-7 p-5 md:p-9">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div><p className="text-sm text-slate-500">Bem-vindo ao seu centro de gerenciamento</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-[28px]">Visão geral</h2><p className="mt-1 text-sm text-slate-500">Acompanhe suas sessões e o estado do ambiente local.</p></div>
            <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"><Plus size={17} />Adicionar sessão</button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Sessões cadastradas", value: "0", note: "Nenhuma sessão conectada", icon: Smartphone, color: "blue" },
              { label: "Conectadas", value: "0", note: "Aguardando configuração", icon: Wifi, color: "emerald" },
              { label: "Desconectadas", value: "0", note: "Sem sessões ativas", icon: WifiOff, color: "slate" },
              { label: "Saúde do sistema", value: "—", note: "Diagnóstico ainda não iniciado", icon: Gauge, color: "violet" }
            ].map((card) => {
              const Icon = card.icon;
              return <div key={card.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_22px_rgba(22,34,56,.035)]">
                <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{card.label}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-slate-500"><Icon size={17} /></span></div>
                <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{card.value}</p><p className="mt-1 text-[11px] text-slate-400">{card.note}</p>
              </div>;
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_22px_rgba(22,34,56,.035)] md:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h3 className="font-bold text-slate-900">Suas sessões</h3><p className="mt-1 text-xs text-slate-400">Visão rápida das contas cadastradas</p></div><button className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Plus size={14} />Nova sessão</button></div>
              <div className="relative mt-5"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar sessões..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-300 focus:bg-white" /></div>
              <div className="mt-4 space-y-2">
                {filtered.map((session) => <div key={session.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition hover:border-slate-200 hover:bg-slate-50/60">
                  <div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><Smartphone size={18} /></div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{session.name}</p><p className="mt-0.5 truncate text-xs text-slate-400">{session.phone}</p></div></div>
                  <div className="ml-3 flex items-center gap-3"><span className="hidden items-center gap-1.5 text-[11px] text-slate-500 sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${session.tone === "amber" ? "bg-amber-400" : "bg-slate-300"}`} />{session.status}</span><button aria-label="Mais opções" className="rounded-lg p-2 text-slate-400 hover:bg-white"><MoreHorizontal size={17} /></button></div>
                </div>)}
                {filtered.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Nenhuma sessão encontrada.</p>}
              </div>
              <p className="mt-4 text-[11px] text-slate-400">A lista será conectada ao gerenciador local de sessões nas próximas etapas.</p>
            </div>

            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_22px_rgba(22,34,56,.035)]">
                <div className="flex items-center justify-between"><div><h3 className="font-bold text-slate-900">Atividade recente</h3><p className="mt-1 text-xs text-slate-400">Eventos deste ambiente</p></div><Activity size={18} className="text-slate-400" /></div>
                <div className="mt-7 flex flex-col items-center py-5 text-center"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-50 text-slate-400"><Activity size={21} /></div><p className="mt-3 text-sm font-semibold text-slate-700">Tudo tranquilo por aqui</p><p className="mt-1 max-w-[220px] text-xs leading-relaxed text-slate-400">Quando houver eventos de conexão, eles aparecerão nesta área.</p></div>
              </div>
              <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-600 to-indigo-600 p-5 text-white shadow-lg shadow-blue-600/15">
                <div className="flex items-center justify-between"><span className="text-xs font-semibold text-blue-100">MATURADOR OS</span><Command size={18} className="text-blue-100" /></div>
                <h3 className="mt-5 text-lg font-bold">Seu ambiente, em um só lugar.</h3>
                <p className="mt-2 text-xs leading-relaxed text-blue-100">Um painel local para organizar sessões próprias, acompanhar conexões e consultar eventos.</p>
                <div className="mt-5 flex items-center gap-2 text-[11px] text-blue-100"><ShieldCheck size={14} />Privacidade e controle local</div>
              </div>
            </div>
          </div>

          <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-[11px] text-slate-400 sm:flex-row"><span>Maturador OS · Versão inicial 0.1.0</span><span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Interface carregada · Motor ainda não conectado</span></footer>
        </div>
      </section>
    </main>
  );
}
