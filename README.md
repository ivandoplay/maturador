# Maturador OS

Painel local para gerenciamento e diagnóstico de sessões WhatsApp próprias no Windows.

## Escopo inicial

O primeiro MVP será focado em:
- Painel local em português brasileiro.
- Cadastro e identificação das sessões.
- Fluxo de conexão e diagnóstico de sessão.
- Indicadores de conexão, disponibilidade e erros.
- Caixa de entrada para consulta de mensagens recebidas.
- Biblioteca local para organizar arquivos e anexos.
- Configurações e backup manual.

## Limites do produto

O projeto não implementará aquecimento artificial de chips, tráfego simulado, conversas automatizadas entre contas para fabricar histórico, distribuição de disparos, nem mecanismos para evitar limites, bloqueios ou detecção antispam. Qualquer envio futuro deverá ser uma ação legítima, autorizada e iniciada pelo usuário, respeitando as regras aplicáveis do WhatsApp.

Baileys é uma integração não oficial e pode sofrer alterações ou deixar de funcionar. O projeto deve tratar desconexões e incompatibilidades com segurança, sem prometer disponibilidade.

## Direção técnica inicial

- Aplicação local para Windows, acessível pelo navegador.
- TypeScript.
- Next.js para o painel.
- Camada de serviço separada para integrações e sessões.
- Persistência local escolhida após validar requisitos e compatibilidade.
- Segredos de sessão fora do Git e protegidos por permissões locais.

## Desenvolvimento por etapas

1. Estrutura da aplicação e identidade visual.
2. Dashboard e navegação.
3. Cadastro e estado das sessões (com dados demonstrativos apenas na interface).
4. Persistência local e backups.
5. Integração de conexão, após validar a compatibilidade e os limites de uso.
6. Caixa de entrada e visualização de mídia.
7. Testes e empacotamento para Windows.

## Executar

Os comandos serão documentados quando a estrutura inicial estiver pronta.
