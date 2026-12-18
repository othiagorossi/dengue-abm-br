# Dados: casos de dengue em São Paulo (InfoDengue)

`infodengue-sao-paulo.csv` traz os casos semanais de dengue do município de São Paulo (SP), código IBGE 3550308, publicados pelo [InfoDengue](https://info.dengue.mat.br), sistema de alerta de arboviroses da Fiocruz e da FGV. Os casos vêm das notificações ao SINAN.

- **Baixado em:** 18 de dezembro de 2026, pela API `alertcity`:
  `https://info.dengue.mat.br/api/alertcity?geocode=3550308&disease=dengue&format=csv&ew_start=1&ew_end=53&ey_start=2014&ey_end=2026`
- **Período:** semana epidemiológica 1 de 2014 (começa em 29/12/2013) até a semana 49 de 2026 (começa em 06/12/2026), 676 semanas.
- **SHA-256 do arquivo:** `74b4fa31a00c060d3006f5c5f2a87daa98d0535c4a733697b42808fd236e8960` (o teste `test/dados.test.ts` confere).

## Colunas

Copiadas da API sem alteração, em ordem cronológica:

| Coluna | O que é |
|---|---|
| `data_iniSE` | Primeiro dia (domingo) da semana epidemiológica |
| `SE` | Semana epidemiológica, AAAASS |
| `casos` | Casos notificados na semana |
| `casos_est` | Casos estimados pelo InfoDengue, corrigindo o atraso de notificação |

As semanas mais recentes ainda recebem notificações atrasadas: em dezembro de 2026, `casos` e `casos_est` só diferem a partir de outubro de 2026. A comparação com o modelo usa `casos` e só temporadas completas (até 2025/26), em que as duas colunas coincidem.

## Atualizar

`node scripts/baixar-infodengue.ts` baixa de novo e regrava o arquivo. Como o InfoDengue revisa as semanas recentes, isso muda o arquivo e os resultados: o arquivo que acompanha cada versão publicada é o que vale para ela.

## Como citar

Cite o InfoDengue como fonte dos dados, por exemplo: Codeço, C. T. et al. InfoDengue: a nowcasting system for the surveillance of dengue fever transmission. *bioRxiv*, 2016. https://doi.org/10.1101/046193. Dados obtidos em https://info.dengue.mat.br.

Não foi encontrada uma licença explícita para os dados no site do InfoDengue (dezembro de 2026). Os números vêm de notificações públicas e são redistribuídos aqui apenas para tornar a comparação reprodutível, com crédito à fonte.
