# Descrição ODD do modelo de agentes

Descrição no formato ODD (Visão geral, Conceitos de projeto, Detalhes), segundo Grimm et al. (2020). Cobre o modelo baseado em agentes; o modelo de estoques e fluxos está descrito por suas equações no README. O código de referência é `src/modelo.ts` (classe `DengueABM`).

## 1. Propósito e padrões

Propósito: ensinar por que a dengue volta todo verão e por que alguns verões têm muito mais infecções do que outros, comparando dois jeitos de construir o mesmo modelo (estoques e fluxos e agentes) com os mesmos parâmetros. Não é um modelo de previsão.

Padrões que o modelo deve reproduzir, de forma qualitativa: infecções concentradas no verão, depois do pico da chuva; um verão forte seguido de verões fracos por causa da imunidade; queda das infecções quando se eliminam criadouros; e nova explosão quando chega um tipo de vírus para o qual a população não tem imunidade.

## 2. Entidades, variáveis de estado e escalas

- **Pessoas** (4.800): casa (fixa, 3 pessoas por casa), local do dia (sorteado a cada dia) e estado (0 pode se infectar, 1 infectada, 2 imune).
- **Mosquitos** (cerca de 9.600 na média do ano, até 60.000 no máximo do código): casa onde estão e estado (0 pode se infectar, 1 vírus amadurecendo, 2 transmite).
- **Casas** (1.600): células de uma grade de 40 por 40, sem bordas periódicas.
- **Ambiente**: capacidade de suporte de mosquitos K(t), que depende da chuva sazonal e dos criadouros eliminados; temperatura constante.

Escalas: um passo é um dia; os resultados são somados por semana; a simulação dura 156 semanas (três anos), começando em 1º de agosto. A grade é abstrata, sem unidade de distância.

## 3. Visão geral do processo e escalonamento

A cada dia, nesta ordem:

1. **Circulação.** Cada pessoa fica em casa ou, com probabilidade `circ`, passa o dia numa casa sorteada (uniforme).
2. **Mosquitos**, em sequência pela lista, cada um com estes passos:
   1. se o vírus está amadurecendo, passa a transmitir com probabilidade 1/τ(T);
   2. com probabilidade `a`, pica uma pessoa sorteada entre as que estão na casa dele (se não houver ninguém, não pica). Se o mosquito transmite e a pessoa pode se infectar, a picada infecta com probabilidade `b` (a infecção vale no fim do dia). Se o mosquito pode se infectar e a pessoa está infectada, ele se infecta com probabilidade `c`;
   3. com probabilidade 0,3, voa para uma das quatro casas vizinhas, sorteada; na borda, um voo para fora da grade o deixa onde está;
   4. morre com probabilidade `μ`. O último mosquito da lista ocupa o lugar dele e é processado em seguida, no mesmo dia.
3. **Nascimentos.** Nasce um número Poisson(μ·K(t)) de mosquitos, cada um numa casa sorteada, no estado 0.
4. **Recuperação.** Cada pessoa infectada fica imune com probabilidade `γ`.
5. **Importação.** Com probabilidade `ι`, uma pessoa sorteada recebe uma infecção de fora.
6. **Infecções do dia.** As pessoas picadas por mosquitos que transmitiram, ou importadas, passam ao estado 1, se ainda podiam se infectar.

## 4. Conceitos de projeto

- **Princípios básicos.** Transmissão vetorial de Ross e Macdonald: o número reprodutivo depende de mosquitos por pessoa, da taxa de picadas ao quadrado (uma para o mosquito se infectar, outra para transmitir), da sobrevivência do mosquito durante a incubação e da duração da infecção humana.
- **Emergência.** A sazonalidade das infecções, o atraso em relação à chuva, o padrão de um verão forte e verões fracos e a diferença entre os dois modelos surgem das regras locais.
- **Adaptação, objetivos, aprendizado, predição.** Não há.
- **Sensoriamento.** Um mosquito só pica quem está na mesma casa no dia.
- **Interação.** Direta, pela picada entre mosquito e pessoa na mesma casa.
- **Estocasticidade.** Circulação, picadas, transmissão, voo, morte, nascimentos, recuperação e importação são sorteados. Gerador de Park e Miller (multiplicador 16807), com semente fixa.
- **Coletivos.** Não há.
- **Observação.** Infecções novas por semana, número de pessoas que já se infectaram e mosquitos que transmitem por casa (previsto para o desenho da plataforma).

## 5. Inicialização

Todos começam podendo se infectar. Os mosquitos iniciais são round(K(0)), cada um numa casa sorteada, no estado 0. Depois, `infectadosIniciais` pessoas sorteadas (2, por padrão) passam ao estado 1; essas infecções contam na primeira semana. A ordem dos sorteios é fixa e faz parte da reprodutibilidade.

## 6. Dados de entrada

O modelo não usa dados externos como entrada. A chuva é uma função cosseno com pico no dia 170 a partir de 1º de agosto e amplitude `rain`. Os casos semanais de São Paulo publicados pelo InfoDengue (`dados/infodengue-sao-paulo.csv`) servem só para comparar, depois da simulação, a forma e o calendário da curva (ver README); nenhum parâmetro é estimado a partir deles.

## 7. Submodelos

- **Capacidade de suporte:** K(t) = N · m0 · (1 − elim) · max(0, 1 + rain · cos(2π (t − 170) / 365)), com m0 = 2.
- **Incubação no mosquito:** τ(T) = 10 − 0,8 · (T − 26), limitada entre 6 e 16 dias.
- **Poisson:** produto de uniformes para média até 30; aproximação normal (Box-Muller), arredondada e sem negativos, acima de 30.
- **Vírus novo:** quando acionado, todas as pessoas imunes voltam ao estado 0.

Parâmetros: a = 0,3; b = c = 0,35; γ = 1/7; μ = 1/14; ι = 0,1 por dia; voo 0,3 por dia. Valores ilustrativos, não calibrados.

## Referência

Grimm, V. et al. (2020). The ODD protocol for describing agent-based and other simulation models: A second update to improve clarity, replication, and structural realism. *Journal of Artificial Societies and Social Simulation*, 23(2), 7. https://doi.org/10.18564/jasss.4259
