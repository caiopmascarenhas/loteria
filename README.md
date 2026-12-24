# Loteria

Aplicativo pessoal para registro e conferência de comprovantes já adquiridos. Não realiza apostas.

## Desenvolvimento

Node.js 24 LTS. `npm ci`, `npm run dev`; `npm test` e `npm run build`.
Acesse /loteria/ no servidor de desenvolvimento.

## Arquitetura

React + TypeScript + Vite; store configurada com Redux Toolkit, hooks tipados, entidades normalizadas com createEntityAdapter, persistência versionada via listener middleware e RTK Query para resultados. Zod valida dados persistidos, resultados e backups. O domínio de conferência tem testes unitários. PDF.js e Tesseract são importados sob demanda. Os documentos são processados localmente; modelos OCR são obtidos pela rede quando necessário.

## Funcionalidades

Cadastro manual em lote, OCR de prints e PDF (até 15 MB, 10 páginas), revisão obrigatória, edição, exclusão, filtros, paginação, histórico de resultados, conferência, premiações e backup JSON. O valor de compra é informado por jogo. Arquivos originais não são armazenados: conserve os comprovantes.

A conferência automática simples cobre Mega-Sena, Quina, Lotofácil, Lotomania e Super Sete de uma dezena por coluna. Para as modalidades com regras adicionais, múltiplos sorteios ou rateios específicos, use a conferência manual. Os valores são registrados apenas se houver rateio correspondente. O aplicativo não valida autenticidade ou elegibilidade de um bilhete. Confirme tudo no portal oficial.

A API do portal da Caixa não é documentada para terceiros. Há fallback Guidi e registro manual quando a consulta não funciona (inclusive CORS, limites e disponibilidade). Nenhum serviço recebe as dezenas registradas. localStorage é específico ao navegador e domínio e pode ser apagado; exporte backups.

## GitHub Pages

Crie um repositório público `loteria` e envie o conteúdo para a branch `main`. Em Settings → Pages → Build and deployment → Source, escolha GitHub Actions. Execute o workflow GitHub Pages se necessário. A base do Vite é /loteria/. Não envie comprovantes nem backups ao repositório.

Referências:

- https://vite.dev/guide/static-deploy.html
- https://redux-toolkit.js.org/api/configureStore
- https://redux-toolkit.js.org/api/createEntityAdapter
- https://redux-toolkit.js.org/api/createListenerMiddleware
- https://redux-toolkit.js.org/rtk-query/overview
- https://react-redux.js.org/using-react-redux/usage-with-typescript

## Calendário de concursos

O cadastro sugere o próximo concurso informado pela API (`numeroConcursoProximo`, `dataProximoConcurso`), sem estimar datas não divulgadas. A lista de concursos realizados consulta cinco por página, reutilizando o cache RTK Query e os resultados já salvos. A data de compra e a data prevista do sorteio são campos separados; backups antigos continuam compatíveis. Concursos futuros além do próximo divulgado podem ser registrados manualmente com a data do cronograma oficial.

## Bolões

Registre bolões de comprovantes já adquiridos, o total de cotas do comprovante, participantes e cotas de cada pessoa. Vincule jogos existentes ou registre comprovantes no bolão. O vínculo é exclusivo e a exclusão do bolão preserva os jogos. O valor de cada jogo deve corresponder ao valor integral da aposta registrada; o prêmio é o integral da combinação conferida pelo motor de resultados. O rateio de valores conhecidos usa aritmética em centavos e maiores restos, sem redistribuir cotas de terceiros não cadastrados. Enquanto houver resultado, rateio ou modalidade a conferir, os prêmios conhecidos são parciais. A contribuição é calculada proporcionalmente ao custo integral, e o status "recebido" é anotado manualmente, sem transações. Os dados e backups incluem bolões e participantes, mantendo compatibilidade com backups anteriores.
