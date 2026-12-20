# Arquitetura inicial — Maturador OS

## Princípios

- Local-first: execução no Windows e painel acessado localmente.
- Separação de responsabilidades: interface, aplicação, domínio e adaptadores externos.
- Sessões isoladas: falhas de uma sessão não devem derrubar o painel.
- Segredos fora do repositório: credenciais nunca entram no Git.
- Observabilidade simples: status, avisos e erros úteis.
- Integração conservadora: mudanças na biblioteca não oficial devem ser isoladas atrás de um adaptador.

## Módulos planejados

| Módulo | Responsabilidade |
|---|---|
| Dashboard | Resumo do estado local e das sessões |
| Session Registry | Cadastro e metadados das sessões |
| Session Adapter | Integração isolada com a biblioteca de conexão |
| Inbox | Consulta de mensagens recebidas |
| Media Library | Organização local de arquivos |
| Diagnostics | Estado, erros e eventos |
| Backup | Exportação manual de dados não secretos e configurações |

## Limites funcionais

Não fazem parte da arquitetura: tráfego artificial para aquecer contas, mensagens automáticas entre contas para fabricar histórico, rotação de remetentes, simulação de comportamento humano ou lógica para contornar limites e sistemas antispam. O painel pode oferecer gerenciamento de sessões próprias, diagnóstico e consulta de mensagens; qualquer ação de envio futura deverá ser legítima, autorizada e iniciada pelo usuário.

## Próxima etapa técnica

Antes de integrar Baileys, validar a versão suportada do Node.js, o fluxo de autenticação, os eventos de desconexão e os termos aplicáveis. A integração deve ficar em um adaptador independente para que o restante do sistema não dependa diretamente da biblioteca.
