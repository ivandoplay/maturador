# Adaptador WhatsApp local

O Maturador OS usa Baileys apenas para vincular e administrar sessões de contas próprias.

## Requisitos

- Node.js 20 ou superior (recomendado usar uma versão LTS atual).
- Aplicação executada localmente com `npm run dev` ou `npm run build && npm start`.
- Não implantar este adaptador em Vercel/serverless: os sockets são persistentes em memória e as chaves ficam no disco local.

## Instalação

```bash
npm install
npm run dev
```

Abra **Sessões**, cadastre um número e use **Conectar por QR** ou informe o telefone com DDI + DDD e use **Gerar código**. No aplicativo WhatsApp, abra **Aparelhos conectados** e conclua o vínculo.

## Dados locais

As credenciais e chaves criptográficas são gravadas em `.sessions/<id-da-sessao>/`. Essa pasta está no `.gitignore`. Não a compartilhe, não a envie para o Git e não a inclua em backups comuns. Quem tiver acesso a esses arquivos poderá assumir a sessão vinculada.

A implementação usa `useMultiFileAuthState`, que a documentação do Baileys recomenda apenas para desenvolvimento e uso simples. Para uso multiusuário ou produção, implemente um armazenamento de autenticação dedicado e protegido.

## Limitações desta primeira integração

- O QR e o código de pareamento são exibidos no painel.
- O status é atualizado por consulta periódica ao servidor local.
- O socket é mantido no processo Node.js; reiniciar o processo encerra conexões em memória. A autenticação salva permite reconectar.
- Ainda não há envio de mensagens, automações, sincronização de histórico ou processamento de mídia.
- Baileys é uma biblioteca não oficial, não afiliada ao WhatsApp. Mudanças no protocolo podem interromper a conexão.

Use somente números que você administra e respeite os termos e limites do serviço.
