# odia

hábitos e foco. sem login, sem servidor, sem notificação. tudo fica no aparelho de quem usa.

## antes de publicar: a fonte

o app usa a fonte Orbit, que vai dentro dele (nada é carregado da internet).
falta só o arquivo:

1. baixe este zip, que já vem só com latin + latin-ext, peso regular, em woff2:
   https://gwfh.mranftl.com/api/fonts/orbit?download=zip&subsets=latin,latin-ext&variants=regular&formats=woff2
   (se o link não funcionar: abra https://gwfh.mranftl.com/fonts/orbit, marque só **latin** e **latin-ext**, estilo **regular**, escolha **modern browsers** e baixe)
2. pegue o arquivo `.woff2` de dentro do zip e renomeie pra `orbit.woff2`
3. coloque em `fonts/orbit.woff2` (a licença `OFL.txt` já está nessa pasta)

sem esse arquivo o app funciona igual, só que com a fonte do sistema.

## publicar no github pages

1. crie um repositório chamado `odia` no github
2. suba todos os arquivos desta pasta pra raiz do repositório
3. no repositório: **settings → pages → build and deployment → source: deploy from a branch**, branch `main`, pasta `/ (root)` → save
4. em um ou dois minutos o site fica em `https://seunome.github.io/odia/`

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
- `fonts/`: a fonte Orbit e a licença
- `icons/`: ícones da tela de início
