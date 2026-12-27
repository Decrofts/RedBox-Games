# RedBox Games

[Abrir RedBox Games](https://decrofts.github.io/RedBox-Games/)

A página inicial fica em index.html e usa redbox.css. Para adicionar outro jogo, crie uma pasta própria com index.html, inclua um link na seção games da página inicial e reserve chaves de armazenamento específicas para ele.

## [Quem Sou?](https://decrofts.github.io/RedBox-Games/quem-sou/)

O jogo e seus temas ficam em quem-sou/. As chaves de armazenamento anteriores foram preservadas.

Jogo de adivinhação em português para 2 a 4 equipes no mesmo aparelho. O site é estático e não precisa de cadastro, servidor de aplicação ou banco pago.

## Partida

No modo Rápido, escolha o tempo e o tema para jogar sem pontuação. As partidas rápidas não entram no histórico. O Modo Kids funciona nas duas modalidades.

No modo Equipe, escolha o tema, os nomes das equipes, a duração e quantos turnos cada equipe vai jogar. Permita o sensor se o navegador solicitar. Com a rotação desbloqueada, segure o aparelho na horizontal, na testa e com a tela voltada para o grupo.

- Com o celular na testa, incline a cabeça para a frente para acertar ou para trás para errar. Cada erro vale zero. Volte ao centro entre cartas.
- Sem sensor, use os botões ou as setas ↓ e ↑.
- Em Ações, use apenas gestos. Nos demais temas, dê dicas sem dizer a resposta.
- Ao fim do turno, toque nas cartas para corrigir os resultados e confirme os pontos.

A tela cheia depende do navegador. A página usa a área disponível se a solicitação for recusada. Girar para retrato ou trocar de aba pausa o turno. O navegador guarda a partida em localStorage, incluindo a revisão pendente. Recarregar no meio de um turno reinicia esse turno. O Histórico mostra a data, as equipes, os pontos e o resultado das partidas concluídas. Partidas interrompidas ficam de fora. Use Limpar histórico para apagar esses registros. Limpar os dados do site também remove a partida em andamento. Os nomes, os pontos e as leituras do sensor não são enviados ao servidor.

## Temas

Cada arquivo em temas é uma lista JSON de textos. Para acrescentar um tema, crie um arquivo como temas/frutas.json com uma lista de palavras e adicione uma entrada em temas/index.json.

```json
{"id":"frutas","name":"Frutas","color":"#ffbf77"}
```

Use o nome do arquivo sem extensão como id. O mapa art em game.js define o emoji opcional. O jogo embaralha o tema e esgota o baralho antes de repetir, enquanto o tema permanecer selecionado.

## Desenvolvimento

Execute `python -m http.server 8000 --bind 127.0.0.1` na raiz e abra http://localhost:8000. Para testar os sensores em um celular, use a página publicada em HTTPS. Abrir diretamente o HTML pelo sistema de arquivos pode bloquear a leitura dos JSON.

GitHub Pages publica a raiz da branch main. Para atualizar, envie as alterações a essa branch. A fonte Baloo 2 acompanha o projeto sob a licença em FONT-LICENSE.txt.

## Modo Kids

Na tela de temas, ligue o Modo Kids para escolher Animais ou Objetos com ilustrações. Os desenhos são carregados antes da contagem. O modo normal tem 100 cartas por tema. O Kids usa listas separadas em temas/kids/ com 40 cartas por tema. Ao adicionar palavras no Kids, associe cada texto ao nome de um SVG local (sem extensão) em temas/imagens.json.

Os SVG com nomes em códigos Unicode são gráficos originais sem alterações de [Twemoji](https://github.com/jdecked/twemoji), Twitter, Inc. e colaboradores, distribuídos sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), pacote @twemoji/svg 15.0.0. Os demais desenhos foram criados para o jogo.
## [Cantarola!](https://decrofts.github.io/RedBox-Games/cantarola/)

Passe o celular a quem vai cantarolar. Essa pessoa revela a música em segredo, pode trocar antes do início e dá a pista sem usar palavras. A resposta é julgada pelo grupo. Se o tempo acabar, o resultado inicial é erro.

- Rápido e Kids não contam pontos. Kids usa o catálogo infantil.
- Em Equipes, cada equipe tem uma música por rodada. Cada acerto vale um ponto. Há até três trocas por turno, reservando uma música para cada turno restante. É possível corrigir o resultado antes de avançar.
- Estilos, décadas, origens, idiomas e dificuldades podem ser combinados. Seleções na mesma categoria são alternativas. A seleção vazia aceita todas as opções daquela categoria.

### Áudios e privacidade

Em Áudios e YouTube, pesquise uma música e selecione um arquivo compatível que você tem autorização para usar. Para importar vários arquivos, nomeie cada um como Título.ext ou Artista - Título.ext. Só há vínculo automático para uma correspondência única. A importação em lote ignora vínculos existentes. Para remover ou substituir um arquivo, abra a música vinculada.

A reprodução é tentada após o resultado, inclusive por tempo esgotado. Se o navegador bloquear o início automático, toque no controle do áudio. O catálogo não traz gravações. Para vídeos próprios ou autorizados, cole o link do YouTube na música e salve. O ID fica no navegador. O player incorporado conecta ao YouTube na tela de resultado e só solicita reprodução automática com mais da metade do player visível. Se o vídeo não aceitar incorporação, escolha outro ou use o áudio local. Não há envio de arquivos ao servidor.

O navegador guarda os arquivos no IndexedDB (redbox.cantarola) e as preferências e o histórico em localStorage (prefixo cantarola.). Limpar os dados do site também apaga os vínculos. As partidas em curso não são restauradas ao atualizar a página.

### Catálogo

Os arquivos em cantarola/musicas/ são listas JSON. Mantenha cada id estável e exclusivo, pois o navegador usa esse número para localizar o áudio. Para adicionar um estilo, inclua o nome do arquivo em files no início de cantarola/game.js.

Os anos são referências de gravação ou lançamento, incluindo regravações. Origem usa o artista ou versão de referência. Estilo e dificuldade são classificações editoriais. Compositores podem incluir só parte dos autores. O catálogo é para jogo e não constitui ficha técnica oficial.
