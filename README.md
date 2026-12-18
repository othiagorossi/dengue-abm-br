# Dengue em dois paradigmas: estoques e fluxos e agentes

![DOI](https://doi.org/10.5281/zenodo.25395989)

Modelo didático da dengue com humanos e mosquitos, escrito duas vezes com os mesmos parâmetros: um modelo de estoques e fluxos (dinâmica de sistemas, na linha de Ross e Macdonald) e um modelo baseado em agentes, com pessoas em casas e cada mosquito como um indivíduo. Os dois rodam lado a lado numa cidade inventada de 4.800 pessoas, por três anos, para mostrar por que a dengue volta todo verão e explode em alguns anos.

Este pacote é a base da simulação de dengue da plataforma [stochastica](https://stochastica.xyz.br), com os mesmos parâmetros e a mesma semente, os números serão os mesmos.

O pacote traz também os casos semanais de dengue de São Paulo publicados pelo [InfoDengue](https://info.dengue.mat.br) (2014 a 2026) e compara com eles a **forma** da curva do modelo: em que semana vem o pico e como a temporada sobe e desce. A comparação não mede tamanho, e nenhum parâmetro é estimado a partir destes dados.

**Não é previsão nem ferramenta de decisão.** Os parâmetros são ilustrativos e não foram calibrados com dados. Para a situação de uma cidade real, consulte o InfoDengue e a secretaria de saúde.

> **Summary (English).** A teaching model of dengue with humans and mosquitoes, implemented twice with the same parameters: a stock-and-flow (Ross–Macdonald type) model and an agent-based model with people in houses on a 40 × 40 grid and individual mosquitoes. A fictional city of 4,800 people is simulated for three years with seasonal rainfall. The package also ships weekly dengue case counts for São Paulo, Brazil, from InfoDengue (2014–2026) and compares the timing and shape of the model's first season with the city's epidemic seasons; nothing is fitted to these data. The code is plain TypeScript with no dependencies and runs directly on Node.js 22.18 or later. Parameters are illustrative and uncalibrated; this is not a forecasting tool. Documentation is in Portuguese.

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22.18 ou mais recente. Não há nada para instalar: o Node roda os arquivos TypeScript direto.

```bash
node scripts/reproduzir.ts   # roda todos os experimentos e grava resultados/
node --test test/*.test.ts   # confere que o código produz os números deste README
```

O script de reprodução leva cerca de meio minuto e grava:

- `resultados/resultados.json`: todos os números dos experimentos abaixo;
- `resultados/semanal-padrao.csv`: a corrida com os valores de partida, semana a semana, nos dois modelos;
- `resultados/curvas-infodengue.csv`: a curva típica de São Paulo e a do primeiro ano do modelo, cada uma dividida pelo próprio pico.

Os dados do InfoDengue já vêm no pacote (`dados/infodengue-sao-paulo.csv`, descrito em [dados/LEIAME.md](dados/LEIAME.md)). `node scripts/baixar-infodengue.ts` baixa uma versão nova, mas muda os números da comparação.

Para usar o modelo no seu próprio código:

```ts
import { Dengue, PADRAO, summerTotals } from './src/modelo.ts';

const m = new Dengue({ ...PADRAO, elim: 0.3 }); // 30% dos criadouros eliminados
while (!m.done) m.step();                       // 156 semanas
console.log(summerTotals(m.sd.weekly), summerTotals(m.abm.weekly));
```

Para conferir os tipos (opcional): `npm install` e depois `npm run tipos`.

## O que o modelo faz

O tempo começa em 1º de agosto, no seco, com 2 pessoas infectadas. A chuva varia ao longo do ano e chega ao máximo em meados de janeiro. Mais chuva enche os criadouros, que sustentam mais mosquitos. O mosquito pica uma pessoa infectada, o vírus amadurece dentro dele por alguns dias (menos no calor) e então ele passa a transmitir. Quem se infecta transmite por cerca de 7 dias e depois fica imune ao tipo de vírus que pegou.

### Modelo de estoques e fluxos

Pessoas e mosquitos são quantidades que passam de um estado a outro. Todo mosquito pode picar qualquer pessoa, e não há sorte: a mesma regulagem dá sempre a mesma curva. As equações são integradas pelo método de Euler, com passo de 6 horas.

```
dSm/dt = μ·K(t) − a·c·(Ih/N)·Sm − μ·Sm
dEm/dt = a·c·(Ih/N)·Sm − Em/τ − μ·Em
dIm/dt = Em/τ − μ·Im
dSh/dt = −(a·b·Im/N + ι/N)·Sh
dIh/dt =  (a·b·Im/N + ι/N)·Sh − γ·Ih
dRh/dt = γ·Ih
```

`Sm`, `Em` e `Im` são os mosquitos que podem se infectar, que estão com o vírus amadurecendo e que transmitem. `Sh`, `Ih` e `Rh` são as pessoas que podem se infectar, infectadas e imunes. `N` é a população humana e `ι` são as infecções que chegam de fora.

A capacidade de suporte de mosquitos no dia `t`, contado a partir de 1º de agosto, é

```
K(t) = N · m0 · (1 − e) · max(0, 1 + chuva · cos(2π (t − 170) / 365))
```

e o número que liga e desliga a dengue (número reprodutivo efetivo, Ross e Macdonald) é

```
R = m · a² · b · c / (γ · μ) · 1 / (1 + τ·μ) · Sh / N
```

com `m` mosquitos por pessoa. Acima de 1, a dengue cresce; abaixo de 1, ela some aos poucos.

### Modelo baseado em agentes

São 4.800 pessoas em 1.600 casas, numa grade de 40 por 40, com 3 moradores por casa. A cada dia, nesta ordem:

1. Cada pessoa passa o dia em casa ou, com a chance dada pela circulação, numa casa sorteada da cidade.
2. Cada mosquito, um de cada vez: se o vírus está amadurecendo, passa a transmitir com chance 1/τ; pica, com chance `a`, uma das pessoas que estão na casa dele, se houver alguém (transmite com chance `b` ou se infecta com chance `c`); voa para uma das quatro casas vizinhas com chance 0,3 (na borda, fica onde está); morre com chance `μ`.
3. Nascem mosquitos novos em casas sorteadas, em número sorteado de uma distribuição de Poisson com média `μ·K(t)`. Começam a picar no dia seguinte.
4. Cada pessoa infectada se torna imune com chance `γ`.
5. Com chance `ι`, chega uma infecção de fora numa pessoa sorteada.
6. As picadas que transmitiram neste dia infectam quem ainda podia se infectar.

A sorte decide cada picada. Uma semente fixa repete a mesma corrida. A função `proximaSemente` gera a semente seguinte, `semente × 48271 mod 2147483647`; é ela que o botão **Nova cidade** da plataforma vai usar.

Uma descrição no formato ODD (Grimm et al.), usado para modelos baseados em agentes, está em [docs/ODD.md](docs/ODD.md).

### Vírus novo

A dengue tem quatro tipos de vírus. O método `newVirus` devolve a todas as pessoas imunes a chance de se infectar, como se chegasse um tipo novo. Na plataforma, ele vai virar o botão "Chega outro tipo de vírus".

## Parâmetros

Os que o usuário pode mexer, com os valores de partida (`PADRAO`) e as faixas previstas para a plataforma:

| Parâmetro | No código | Partida | Faixa prevista |
|---|---|---|---|
| Diferença de chuva entre o verão e o inverno | `rain` | 0,8 | 0 a 1 |
| Temperatura média | `temp` | 26 °C | 20 a 32 °C |
| Criadouros eliminados | `elim` | 0 | 0 a 0,8 |
| Pessoas que passam o dia longe de casa (só agentes) | `circ` | 0,3 | 0 a 1 |
| Semente do sorteio (só agentes) | `seed` | 7 | qualquer inteiro |
| Pessoas infectadas no início | `infectadosIniciais` | 2 | fixo em 2 |

Os fixos (`DG`):

| Parâmetro | Símbolo | Valor |
|---|---|---|
| Pessoas | N | 4.800 (1.600 casas, 3 por casa) |
| Picadas por mosquito por dia | a | 0,3 |
| Chance de uma picada de mosquito infectante infectar a pessoa | b | 0,35 |
| Chance de um mosquito se infectar ao picar uma pessoa infectada | c | 0,35 |
| Dias transmitindo | 1/γ | 7 |
| Dias de vida do mosquito adulto | 1/μ | 14 |
| Mosquitos por pessoa, na média do ano | m0 | 2 |
| Infecções que chegam de fora, por dia | ι | 0,1 |
| Dia do pico da chuva, a partir de 1º de agosto | | 170 (meados de janeiro) |
| Dias para o vírus amadurecer no mosquito | τ | 10 − 0,8·(T − 26), entre 6 e 16 (10 dias a 26 °C) |
| Chance de o mosquito voar para uma casa vizinha num dia (agentes) | | 0,3 |
| Duração | | 156 semanas (3 anos) |

## Resultados

Todos os números abaixo saem de `node scripts/reproduzir.ts` e são conferidos por `node --test test/*.test.ts`. "Ano" vai de agosto a julho (52 semanas). Nos agentes, as sementes são a de partida, 7, e as que `proximaSemente` gera em seguida.

1. **O limiar.** No modelo de estoques, o número reprodutivo começa em 0,28 em agosto e chega a 2,18 na semana 25 do primeiro ano. Os casos chegam depois da chuva: o pico de infecções é na semana 38, em abril.
2. **O primeiro verão é o maior.** Com os valores de partida, o modelo de estoques tem 2.247, 106 e 70 infecções nos três anos. Depois de um verão forte, muita gente fica imune e o número reprodutivo mal passa de 1 no verão seguinte, com a mesma chuva. Nos agentes, a semente 7 dá 1.366, 153 e 34; o primeiro ano foi o maior em 8 de 12 sementes. Nas outras 4, o primeiro verão foi fraco e um dos seguintes foi maior ou parecido: a sorte das primeiras picadas pesa muito.
3. **Eliminar criadouros.** Com 30% dos criadouros eliminados, o primeiro ano cai de 2.247 para 417 infecções nos estoques e de 1.366 para 415 nos agentes (semente 7).
4. **Vírus novo.** Com `newVirus` acionado antes da semana 53, o segundo ano tem 2.556 infecções nos estoques, contra 106 sem o vírus novo. Nos agentes (semente 7), 962 contra 153.
5. **Calor.** A 29 °C, o primeiro ano sobe de 2.247 para 3.209 infecções nos estoques e de 1.366 para 2.043 nos agentes (semente 7), e o pico dos estoques chega duas semanas antes, na semana 36.
6. **Todos em casa.** Sem ninguém circulando, os agentes infectam menos gente em três anos em todas as 5 sementes testadas: de 11,0% a 15,8% da cidade, contra 26,6% a 48,3% com 30% circulando. A dengue precisa ir de casa em casa, e muitas casas nunca são alcançadas.
7. **Os dois modelos não crescem no mesmo ritmo.** Com chuva constante, 50 infectados no início e os mesmos parâmetros, o modelo de estoques sobe de 4 para 42 infecções por semana em 30 semanas. O de agentes oscila entre 10 e 34 por semana, sem a mesma subida (semente 7; a primeira semana dele, 57, inclui os 50 infectados do início). Com chuva constante, o número reprodutivo do modelo de estoques é de cerca de 1,26, e o de agentes parece ficar perto de 1. Há duas explicações prováveis, que não foram medidas separadamente: um mosquito numa casa vazia não pica ninguém (com 3 pessoas por casa em média, cerca de 5% das casas ficam vazias num dia em que todos circulam), e os dias são discretos, o que tira alguns mosquitos antes de o vírus amadurecer.

## Comparação com os dados de São Paulo (InfoDengue)

O modelo mostra infecções numa cidade inventada; o InfoDengue publica casos notificados em São Paulo. Os tamanhos não se comparam. O que se compara é o calendário e a forma da temporada: em que semana vem o pico, em que semana se chega à metade dos casos e como a curva, dividida pelo próprio pico, sobe e desce. Nenhum parâmetro do modelo é estimado a partir destes dados.

**Como.** As semanas do InfoDengue são agrupadas em temporadas de agosto a julho, como os anos do modelo: a semana 1 é a que começa entre 1º e 7 de agosto. Entram as 12 temporadas completas, de 2014/15 a 2025/26. Uma temporada conta como **epidêmica** quando o pico passa de 5 vezes a média de agosto a outubro (semanas 1 a 13). A curva típica de São Paulo é a mediana, semana a semana, das temporadas epidêmicas divididas pelo próprio pico. A semelhança de forma é medida pela correlação entre essa curva e a do primeiro ano do modelo, também dividida pelo pico.

**Resultados** (também conferidos pelos testes):

8. **Sete temporadas epidêmicas.** 2014/15, 2018/19, 2020/21, 2021/22, 2022/23, 2023/24 e 2024/25. Nelas, o pico caiu entre as semanas 33 e 40 (mediana 39, entre março e o começo de maio), e a metade dos casos foi alcançada entre as semanas 33 e 40. Nas outras cinco, a curva é mais plana e o pico, quando aparece, vem mais cedo ou é pequeno perto do nível do resto do ano.
9. **O modelo cai dentro da faixa.** Com os valores de partida, o primeiro ano do modelo de estoques tem pico na semana 38 e chega à metade das infecções na semana 37; a correlação da forma com a curva típica de São Paulo é 0,97. Nos agentes, a semente 7 tem pico na semana 38 e correlação 0,93. Nas 12 sementes, a correlação vai de 0,31 a 0,96: as mais baixas são as corridas em que o primeiro verão foi fraco (resultado 2).
10. **Onde a forma difere.** De agosto a outubro, São Paulo ainda tem cerca de 5% do pico em casos toda semana; o modelo, que começa com 2 infectados e sem transmissão vinda do ano anterior, fica perto de zero. A subida de São Paulo também é mais irregular.

**Como ler.** A coincidência do calendário mostra que, no modelo, mosquitos que acompanham a chuva, mais os atrasos da incubação e da transmissão, bastam para pôr o pico no outono, como em São Paulo. Ela não valida o modelo: o pico da chuva (dia 170) e o ponto de partida foram escolhidos, e uma curva parecida pode sair de mecanismos diferentes. Os números de casos estão sujeitos à subnotificação e às revisões do InfoDengue.

## O que o modelo deixa de fora

- A cidade é inventada, e os parâmetros são ilustrativos, sem calibração com dados.
- A chuva se repete igual todo ano: não há secas, ondas de calor nem El Niño. A temperatura é a mesma o ano todo.
- Os criadouros estão espalhados por igual pela cidade.
- Os quatro tipos de vírus estão resumidos num único evento de vírus novo. Não há formas graves nem o risco maior de uma segunda infecção por outro tipo.
- O modelo conta infecções, não casos notificados. Muitas infecções passam sem sintomas e nunca são notificadas.
- Não há nascimentos, mortes ou mudanças na população humana, nem ovos e larvas de mosquito.

Os dados do InfoDengue só servem para a comparação acima: o modelo não os usa como entrada nem é ajustado a eles.

## Arquivos

- `src/modelo.ts`: o modelo (os dois paradigmas, o gerador de números e os parâmetros).
- `src/dados.ts`: leitura dos dados do InfoDengue e as medidas de forma (sem dependências; roda também no navegador).
- `src/experimentos.ts`: os experimentos que sustentam as seções de resultados.
- `dados/infodengue-sao-paulo.csv` e `dados/LEIAME.md`: os dados de São Paulo e sua origem.
- `scripts/reproduzir.ts`: roda os experimentos e grava `resultados/`.
- `scripts/baixar-infodengue.ts`: baixa de novo os dados do InfoDengue.
- `test/modelo.test.ts` e `test/dados.test.ts`: conferem os números deste README.
- `docs/ODD.md`: descrição no formato ODD.
- `docs/PUBLICAR.md`: como publicar uma versão no Zenodo.

## Como citar

Cite pelo DOI do Zenodo: https://doi.org/10.5281/zenodo.25395989 (todas as versões). Os dados de citação completos estão em CITATION.cff. Se usar a plataforma, cite também a stochastica.

## Referências

- Codeço, C. T. et al. (2016). InfoDengue: a nowcasting system for the surveillance of dengue fever transmission. *bioRxiv*. https://doi.org/10.1101/046193. Dados: https://info.dengue.mat.br
- Macdonald, G. (1957). *The Epidemiology and Control of Malaria*. Oxford University Press.
- Ross, R. (1911). *The Prevention of Malaria*. 2ª ed. John Murray.
- Smith, D. L., Battle, K. E., Hay, S. I., Barker, C. M., Scott, T. W. e McKenzie, F. E. (2012). Ross, Macdonald, and a theory for the dynamics and control of mosquito-transmitted pathogens. *PLoS Pathogens*, 8(4), e1002588. https://doi.org/10.1371/journal.ppat.1002588
- Grimm, V. et al. (2020). The ODD protocol for describing agent-based and other simulation models: A second update to improve clarity, replication, and structural realism. *Journal of Artificial Societies and Social Simulation*, 23(2), 7. https://doi.org/10.18564/jasss.4259
- Park, S. K. e Miller, K. W. (1988). Random number generators: good ones are hard to find. *Communications of the ACM*, 31(10), 1192–1201. https://doi.org/10.1145/63039.63042

## Licença

MIT. Veja [LICENSE](LICENSE).
