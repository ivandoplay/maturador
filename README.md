# MotoStock PDV

Sistema desktop para controle de estoque, consulta de preços e vendas de uma oficina de motocicletas.

## Tecnologias
- Tauri 2 + Rust
- React + TypeScript + Vite
- SQLite local com `rusqlite`
- Lucide

## Requisitos de desenvolvimento
- Node.js 20+
- Rust stable
- Dependências de desenvolvimento do Tauri 2 para Windows (Microsoft C++ Build Tools e WebView2)

## Executar em desenvolvimento
```bash
npm install
npm run tauri dev
```

## Gerar instalador Windows
```bash
npm run tauri build
```

O banco SQLite é criado automaticamente no diretório de dados do aplicativo do usuário. Não coloque o banco dentro da pasta de instalação.

## Estado atual
Fundação inicial: interface do painel, tema claro/escuro, conexão Tauri, criação automática do banco e comandos para listar/cadastrar produtos. Os módulos de estoque, vendas, movimentações, backup e relatórios ainda serão implementados.
