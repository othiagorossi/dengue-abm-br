// Reproduz todos os resultados citados no README.
// Uso: node scripts/reproduzir.ts
// Escreve resultados/resultados.json (todos os números), resultados/semanal-padrao.csv (a corrida de partida, semana a semana)
// e resultados/curvas-infodengue.csv (a forma da curva de São Paulo e a do modelo, cada uma dividida pelo próprio pico).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DG, PADRAO, summerTotals } from '../src/modelo.ts';
import * as X from '../src/experimentos.ts';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pct = (v: number) => (v * 100).toFixed(1).replace('.', ',') + '%';
const num = (v: number) => v.toLocaleString('pt-BR');

const r = {
  versaoNode: process.version,
  parametrosFixos: DG,
  valoresDePartida: PADRAO,
  limiar: X.limiar(),
  crescimentoInicial: X.crescimentoInicial(),
  partida: X.valoresDePartida(),
  criadouros: X.eliminarCriadouros(),
  virus: X.virusNovo(),
  emCasa: X.todosEmCasa(),
  calor: X.maisCalor(),
  infodengue: X.comparacaoInfoDengue(),
};

const c = r.crescimentoInicial, p = r.partida;
console.log('Modelo da dengue: reprodução dos resultados\n');
console.log(`Limiar (estoques): ${r.limiar.inicio.toFixed(2)} em agosto; máximo de ${r.limiar.maiorPrimeiroAno.toFixed(2)} na semana ${r.limiar.semanaDoMaior} do primeiro ano.`);
console.log(`1. Chuva constante, 50 infectados: infecções por semana de ${c.estoques[0]} a ${c.estoques[c.semanas - 1]} (estoques) e de ${c.agentes[0]} a ${c.agentes[c.semanas - 1]} (agentes) em ${c.semanas} semanas.`);
console.log(`2. Partida, estoques por ano: ${p.estoquesPorAno.map(num).join(', ')} (pico na semana ${p.estoquesPicoSemana}). Agentes: primeiro ano maior em ${p.agentesPrimeiroMaior} de ${p.agentes.length} sorteios.`);
for (const s of p.agentes) console.log(`     semente ${s.seed}: ${s.porAno.map(num).join(', ')}`);
console.log(`3. Criadouros −${r.criadouros.elim * 100}%: primeiro ano de ${num(r.criadouros.estoques.sem)} para ${num(r.criadouros.estoques.com)} (estoques); de ${num(r.criadouros.agentes.sem)} para ${num(r.criadouros.agentes.com)} (agentes, semente ${PADRAO.seed}).`);
console.log(`4. Vírus novo na semana ${r.virus.semana}: segundo ano com ${num(r.virus.estoquesSegundoAno.comVirus)} infecções, contra ${num(r.virus.estoquesSegundoAno.semVirus)} sem (estoques); ${num(r.virus.agentesSegundoAno.comVirus)} contra ${num(r.virus.agentesSegundoAno.semVirus)} (agentes).`);
console.log(`5. Todos em casa vs. 30% circulando (agentes, 3 anos):`);
for (const s of r.emCasa) console.log(`     semente ${s.seed}: ${pct(s.emCasa)} contra ${pct(s.circulando)}`);
console.log(`6. ${r.calor.temp} °C: primeiro ano ${num(r.calor.estoques.primeiroAno.a26)} → ${num(r.calor.estoques.primeiroAno.quente)} (estoques), ${num(r.calor.agentes.primeiroAno.a26)} → ${num(r.calor.agentes.primeiroAno.quente)} (agentes); pico dos estoques na semana ${r.calor.estoques.picoSemana.a26} → ${r.calor.estoques.picoSemana.quente}.`);

const d = r.infodengue, e = d.epidemicas;
const dec = (v: number) => v.toFixed(2).replace('.', ',');
console.log(`7. InfoDengue, São Paulo: ${d.temporadas.length} temporadas completas, ${e.temporadas.length} epidêmicas (${e.temporadas.join(', ')}).`);
console.log(`     pico nas epidêmicas: semanas ${e.semanaDoPico.min} a ${e.semanaDoPico.max} (mediana ${e.semanaDoPico.mediana}); metade dos casos: semanas ${e.semanaMediana.min} a ${e.semanaMediana.max}.`);
console.log(`     estoques: pico na semana ${d.estoques.semanaDoPico}, metade na ${d.estoques.semanaMediana}, correlação da forma ${dec(d.estoques.correlacao)}.`);
console.log(`     agentes, semente ${d.agentesSemente7.seed}: pico na semana ${d.agentesSemente7.semanaDoPico}, metade na ${d.agentesSemente7.semanaMediana}, correlação ${dec(d.agentesSemente7.correlacao)}; nas ${d.agentes.length} sementes, correlação de ${dec(Math.min(...d.agentes.map(a => a.correlacao)))} a ${dec(Math.max(...d.agentes.map(a => a.correlacao)))}.`);

mkdirSync(join(raiz, 'resultados'), { recursive: true });
writeFileSync(join(raiz, 'resultados', 'resultados.json'), JSON.stringify(r, null, 2) + '\n');

const cv = d.curvas;
const curvas = ['semana,sao_paulo_mediana_epidemicas,estoques,agentes_semente_7'];
for (let t = 0; t < 52; t++) curvas.push(`${t + 1},${cv.saoPaulo[t].toFixed(4)},${cv.estoques[t].toFixed(4)},${cv.agentes[t].toFixed(4)}`);
writeFileSync(join(raiz, 'resultados', 'curvas-infodengue.csv'), curvas.join('\n') + '\n');

const m = X.rodar(PADRAO);
const linhas = ['semana,infeccoes_estoques,infeccoes_agentes,R_estoques_fim_da_semana'];
for (let t = 0; t < DG.weeks; t++) linhas.push(`${t + 1},${m.sd.weekly[t].toFixed(3)},${m.abm.weekly[t]},${m.sd.rt[t + 1].toFixed(4)}`);
writeFileSync(join(raiz, 'resultados', 'semanal-padrao.csv'), linhas.join('\n') + '\n');
console.log(`\nTotais da corrida de partida: estoques ${summerTotals(m.sd.weekly).map(v => num(Math.round(v))).join(', ')}; agentes ${summerTotals(m.abm.weekly).map(num).join(', ')}.`);
console.log('Gravado em resultados/resultados.json, resultados/semanal-padrao.csv e resultados/curvas-infodengue.csv.');
