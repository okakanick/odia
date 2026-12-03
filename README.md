# odia

hábitos e foco. sem login, sem servidor, sem notificação. tudo fica no aparelho de quem usa.

abre em: https://okakanick.github.io/odia/

## publicar no github pages

1. crie um repositório chamado `odia` no github
2. suba todos os arquivos desta pasta pra raiz do repositório
3. no repositório: **settings → pages → build and deployment → source: deploy from a branch**, branch `main`, pasta `/ (root)` → save
4. em um ou dois minutos o site fica em `https://okakanick.github.io/odia/`

todos os caminhos são relativos, então funciona nesse subcaminho sem mudar nada.

## instalar

**instalar é o que protege os dados.** no iphone, o safari pode apagar dados de sites que ficam 7 dias sem visita. instalado na tela de início, isso não acontece.

- **iphone:** abra o link no safari → botão compartilhar → adicionar à tela de início
- **android:** abra o link no chrome → menu ⋮ → instalar app

depois do primeiro acesso, o odia abre sem internet (modo avião incluso).

## backup

os dados ficam só no aparelho. em ajustes → seus dados dá pra baixar um backup (arquivo `.json`) e importar de volta, no mesmo aparelho ou em outro.

## publicar uma correção

o app guarda tudo em cache pra funcionar offline. depois de mudar qualquer arquivo, abra `sw.js` e troque `odia-v1` por `odia-v2` (e assim por diante). quem já instalou recebe a versão nova na próxima vez que abrir o app com internet. os dados não são apagados.

## arquivos

- `index.html`, `style.css`, `app.js`: o app inteiro, html + css + javascript puro, sem build
- `manifest.webmanifest`, `sw.js`: o que faz ele ser instalável e funcionar offline
- `fonts/`: a fonte Orbit (só latin e latin-ext, um peso) e a licença OFL
- `icons/`: ícones da tela de início
