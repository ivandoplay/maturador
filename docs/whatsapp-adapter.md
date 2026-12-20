# Maturador OS Core — motor WhatsApp local

O Maturador OS executa a interface Next.js e o motor Baileys em processos Node.js separados. Isso evita que o Next.js empacote os módulos internos e os assets WASM do Baileys no bundle das rotas.

## Requisitos
- Node.js 20 ou superior (recomendado Node LTS atual).
- Windows, macOS ou Linux.
- Contas WhatsApp que você administra.

## Instalação e execução
No Windows, execute `iniciar.bat`. Na primeira execução, ele instala as dependências caso necessário e inicia o motor local e o painel.
Também é possível usar:
```powershell
npm install
npm run dev
```
O motor escuta em `127.0.0.1:3031`. Abra o endereço informado pelo Next.js. Para executar a versão compilada localmente, use `npm run build` e depois `npm start`.

## Segurança e dados
- O motor escuta somente em loopback (`127.0.0.1`), não na rede local.
- Um token aleatório é criado em `.data/engine-token`; a rota do painel usa esse token para falar com o motor.
- Credenciais e chaves ficam em `.sessions/<id-da-sessao>/`. Essas pastas são ignoradas pelo Git.
- Não compartilhe `.data` ou `.sessions`. Faça cópias de segurança protegidas se necessário.
- O motor não oferece endpoints de envio automático nem rotinas para gerar atividade artificial.

## Baileys
A integração usa Baileys, uma biblioteca não oficial e não afiliada ao WhatsApp. Alterações do protocolo podem interromper conexões. A primeira versão permite vincular e desconectar sessões por QR ou código de pareamento; não sincroniza histórico nem processa mídias.
