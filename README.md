# odia

hábitos e foco. sem login, sem servidor, sem notificação. tudo fica no aparelho de quem usa.

**abre em: https://okakanick.github.io/odia/**

![o hoje, o foco e o ritmo do odia](docs/telas.png)

## o que é

o odia abre direto no seu dia. tudo é hábito: sim/não, quantidade ou tempo, todo dia, em dias escolhidos ou x vezes por semana. o hábito de tempo tem play, cronômetro e pomodoro. o ritmo mostra a semana com as cores que você escolhe, e cada mês e cada ano que fecha vira uma retrospectiva pra postar. o dia também vira story, com fundo transparente pra colocar em cima de uma foto.

## o que o odia nunca vai ter

- login, conta ou cadastro
- servidor, nuvem ou sincronização
- notificação, lembrete, som ou vibração
- anúncio, analytics ou rastreamento
- nada carregado de outro site (nem a fonte)

não é só promessa. o `index.html` começa com uma política de segurança (content security policy) que faz o próprio navegador bloquear qualquer conexão do app com a internet. o código que roda no seu celular é este aqui, e dá pra conferir.

## instalar

**instale antes de começar.** instalado, o odia abre sem internet e os dados ficam protegidos. no iphone, o safari pode apagar dados de sites que ficam 7 dias sem visita, e o app instalado não enxerga o que foi feito no navegador.

- **iphone:** abra o link no safari → compartilhar → adicionar à tela de início. no ios 26, o compartilhar fica no menu •••.
- **android:** abra o link no chrome → menu ⋮ → instalar app.
- **computador:** no chrome ou no edge, pelo ícone de instalar na barra de endereço. no mac, safari → arquivo → adicionar ao dock.
- **abriu pelo instagram?** o navegador de dentro do app não instala. toque em ••• e abra no safari ou no chrome.

depois do primeiro acesso, o odia abre sem internet (modo avião incluso).

## seus dados

ficam só no aparelho, no armazenamento do navegador. em ajustes → seus dados dá pra baixar um backup (arquivo `.json`), importar de volta (no mesmo aparelho ou em outro) e apagar tudo. no começo de cada mês, o hoje sugere guardar um backup. no iphone, o menu de compartilhar deixa salvar o backup no icloud drive ou mandar pra você mesmo.

## stories

o exportar gera png com fundo transparente, em 9:16 ou 4:5, com texto branco ou preto. modelos: o dia, a semana, bom dia, pomodoro, lista, 24 horas, +1 −1, tem que querer, um dia de cada vez e tem dia que parece noite. as cores dos hábitos só aparecem no ritmo e no story da semana.

![alguns modelos de story](docs/stories.png)

## por dentro

não tem build nem dependência: é html, css e javascript puro.

- `index.html`, `style.css`, `app.js`: o app inteiro
- `manifest.webmanifest`, `sw.js`: o que faz ele ser instalável e funcionar offline
- `fonts/`: a fonte orbit (só latin e latin-ext, um peso) e a licença dela
- `icons/`: ícones da tela de início
- `tests/`: os testes das regras, sem dependência
- `docs/`: as imagens deste readme

pra rodar no computador, sirva a pasta com qualquer servidor estático (por exemplo `python3 -m http.server`) e abra `http://localhost:8000/`.

### testes

abra `http://localhost:8000/tests/` (ou https://okakanick.github.io/odia/tests/). a página roda as regras do odia no seu navegador e mostra o que passou. ela usa um armazenamento separado, então não encosta nos seus dados. as regras conferidas:

- a semana começa no domingo
- tempo que passa da meia-noite divide entre os dois dias
- hábito de tempo fica feito quando bate o tempo do dia; tempo a mais conta pra semana, e se a semana fechar antes, os dias que faltam ficam feitos
- x por semana aparece todo dia até completar; no de tempo, a meta da semana é tempo × vezes
- dias seguidos: o dia conta se pelo menos 1 hábito foi feito
- falhei conta como não feito; dia fora da frequência é folga
- ainda tá aí? aparece quando um tempo passa do limite
- backup: o que sai é o que volta, e importar limpa dado estranho
- retrospectivas e stories têm o que desenhar, até com pouco histórico

### contribuir

sugestões e correções são bem-vindas nas [issues](https://github.com/okakanick/odia/issues) e em pull requests. antes de propor algo, confira a lista do que o odia nunca vai ter. todo texto do app é em português do brasil, em caixa baixa. mudou uma regra? rode os testes.

### publicar uma correção

o app guarda tudo em cache pra funcionar offline. depois de mudar qualquer arquivo do app, abra `sw.js` e troque `odia-v7` por `odia-v8` (e assim por diante). os dados não são apagados, e a versão aparece em ajustes → código aberto.

quem já instalou recebe a versão nova sozinho: ao abrir o app com internet, ele confere se tem versão nova e recarrega na hora. se a pessoa já estiver mexendo, a troca espera ela sair e voltar pro app, pra não perder o que estava digitando.

### sua própria cópia

faça um fork, e no seu repositório: settings → pages → build and deployment → source: deploy from a branch, branch `main`, pasta `/ (root)`. todos os caminhos são relativos, então funciona em qualquer endereço.

## licença

o odia é software livre, sob a [gpl-3.0](LICENSE): dá pra usar, estudar, mudar e distribuir, desde que as versões modificadas continuem abertas, sob a mesma licença. a fonte orbit é distribuída sob a [sil open font license](fonts/OFL.txt).

copyright (c) 2026 okakanick

---

*in english: odia is a free, open source habits and focus app (pwa). no login, no server, no notifications: everything stays on the device, and a content security policy blocks every network connection. the interface is in brazilian portuguese. licensed under gpl-3.0.*
