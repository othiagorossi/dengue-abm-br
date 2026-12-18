// Experimentos que sustentam o que o README afirma sobre o modelo.
// Cada função roda o modelo e devolve os números; nada aqui é escrito à mão.
import { readFileSync } from 'node:fs';
import { DG, PADRAO, DengueSD, DengueABM, Dengue, summerTotals, proximaSemente } from './modelo.ts';
import type { DengueParams } from './modelo.ts';
import {
  lerInfoDengue, temporadas, semanaDoPico, semanaMediana, razaoPicoBase, normalizar, curvaMediana, correlacao,
  LIMIAR_EPIDEMICA,
} from './dados.ts';

/** As sementes de agentes usadas nos experimentos: a de partida (7) e as que `proximaSemente` gera em seguida. */
export function sementes(n: number, primeira = PADRAO.seed) {
  const out = [primeira];
  while (out.length < n) out.push(proximaSemente(out[out.length - 1]));
  return out;
}

/** Roda os dois modelos por um número de semanas. `virusNaSemana` aciona `newVirus` antes dessa semana. */
export function rodar(p: DengueParams, semanas = DG.weeks, virusNaSemana?: number) {
  const m = new Dengue(p);
  for (let t = 0; t < semanas; t++) {
    if (virusNaSemana === t) m.newVirus();
    m.step();
  }
  return m;
}

/** Só o modelo de estoques (rápido, determinístico). */
export function rodarEstoques(p: DengueParams, semanas = DG.weeks, virusNaSemana?: number) {
  const sd = new DengueSD(p);
  for (let t = 0; t < semanas; t++) { if (virusNaSemana === t) sd.newVirus(); sd.week(t * 7); }
  return sd;
}

/** Só o modelo de agentes. */
export function rodarAgentes(p: DengueParams, semanas = DG.weeks, virusNaSemana?: number) {
  const abm = new DengueABM(p);
  for (let t = 0; t < semanas; t++) { if (virusNaSemana === t) abm.newVirus(); abm.week(t * 7); }
  return abm;
}

const arred = (v: number) => Math.round(v);
const picoSemana = (w: number[]) => w.indexOf(Math.max(...w));

/** 1. Mesmos números, chuva constante, 50 infectados no início: os dois modelos não crescem no mesmo ritmo. */
export function crescimentoInicial(semanas = 30) {
  const p: DengueParams = { ...PADRAO, rain: 0, infectadosIniciais: 50 };
  const sd = rodarEstoques(p, semanas), abm = rodarAgentes(p, semanas);
  return {
    parametros: p, semanas,
    estoques: sd.weekly.map(arred),
    agentes: abm.weekly.slice(),
  };
}

/** 2. Valores de partida: infecções por ano; nos agentes, em quantos sorteios o primeiro ano é o maior. */
export function valoresDePartida(nSementes = 12) {
  const sd = rodarEstoques(PADRAO);
  const porSemente = sementes(nSementes).map(seed => {
    const tot = summerTotals(rodarAgentes({ ...PADRAO, seed }).weekly);
    return { seed, porAno: tot, primeiroMaior: tot[0] > tot[1] && tot[0] > tot[2] };
  });
  return {
    estoquesPorAno: summerTotals(sd.weekly).map(arred),
    estoquesPicoSemana: picoSemana(sd.weekly) + 1,
    estoquesJaInfectados: sd.everInfected() / DG.N,
    agentes: porSemente,
    agentesPrimeiroMaior: porSemente.filter(s => s.primeiroMaior).length,
  };
}

/** 3. Eliminar 30% dos criadouros encolhe o primeiro verão. Agentes com a semente de partida. */
export function eliminarCriadouros(elim = 0.3) {
  const base = PADRAO, com = { ...PADRAO, elim };
  return {
    elim,
    estoques: { sem: arred(summerTotals(rodarEstoques(base).weekly)[0]), com: arred(summerTotals(rodarEstoques(com).weekly)[0]) },
    agentes: { sem: summerTotals(rodarAgentes(base).weekly)[0], com: summerTotals(rodarAgentes(com).weekly)[0] },
  };
}

/** 4. Um tipo novo de vírus no fim do primeiro ano (antes da semana 53) faz o segundo verão explodir. */
export function virusNovo(semana = 52) {
  return {
    semana,
    estoquesSegundoAno: { semVirus: arred(summerTotals(rodarEstoques(PADRAO).weekly)[1]), comVirus: arred(summerTotals(rodarEstoques(PADRAO, DG.weeks, semana).weekly)[1]) },
    agentesSegundoAno: { semVirus: summerTotals(rodarAgentes(PADRAO).weekly)[1], comVirus: summerTotals(rodarAgentes(PADRAO, DG.weeks, semana).weekly)[1] },
  };
}

/** 5. Com todos em casa (circulação 0), o modelo de agentes infecta menos gente em três anos. */
export function todosEmCasa(nSementes = 5) {
  return sementes(nSementes).map(seed => ({
    seed,
    emCasa: rodarAgentes({ ...PADRAO, circ: 0, seed }).everInf / DG.N,
    circulando: rodarAgentes({ ...PADRAO, seed }).everInf / DG.N,
  }));
}

/** 6. Calor: a 29 °C o primeiro verão fica maior e o pico do modelo de estoques chega antes. */
export function maisCalor(temp = 29) {
  const base = rodarEstoques(PADRAO), quente = rodarEstoques({ ...PADRAO, temp });
  return {
    temp,
    estoques: {
      primeiroAno: { a26: arred(summerTotals(base.weekly)[0]), quente: arred(summerTotals(quente.weekly)[0]) },
      picoSemana: { a26: picoSemana(base.weekly) + 1, quente: picoSemana(quente.weekly) + 1 },
    },
    agentes: {
      primeiroAno: { a26: summerTotals(rodarAgentes(PADRAO).weekly)[0], quente: summerTotals(rodarAgentes({ ...PADRAO, temp }).weekly)[0] },
    },
  };
}

/** O arquivo de dados do InfoDengue que acompanha esta versão. */
export function dadosSaoPaulo() {
  return readFileSync(new URL('../dados/infodengue-sao-paulo.csv', import.meta.url), 'utf8');
}

/**
 * 7. Forma da curva: o primeiro ano do modelo comparado com as temporadas de dengue de São Paulo (InfoDengue).
 * Compara só o calendário e a forma (semana do pico, semana em que se chega à metade dos casos, curva dividida
 * pelo pico), nunca o tamanho: a cidade do modelo é inventada e os dados são casos notificados, não infecções.
 */
export function comparacaoInfoDengue(nSementes = 12) {
  const ts = temporadas(lerInfoDengue(dadosSaoPaulo()));
  const porTemporada = ts.map(t => {
    const razao = razaoPicoBase(t.casos);
    return {
      temporada: t.rotulo, casos: t.casos.reduce((s, x) => s + x, 0),
      semanaDoPico: semanaDoPico(t.casos), semanaMediana: semanaMediana(t.casos),
      razaoPicoBase: razao, epidemica: razao >= LIMIAR_EPIDEMICA,
    };
  });
  const ep = ts.filter(t => razaoPicoBase(t.casos) >= LIMIAR_EPIDEMICA);
  const picos = ep.map(t => semanaDoPico(t.casos)), medianas = ep.map(t => semanaMediana(t.casos));
  const curvaSP = curvaMediana(ep.map(t => normalizar(t.casos)));
  const sd1 = rodarEstoques(PADRAO, 52).weekly;
  const agentes = sementes(nSementes).map(seed => {
    const w = rodarAgentes({ ...PADRAO, seed }, 52).weekly;
    return { seed, semanaDoPico: semanaDoPico(w), semanaMediana: semanaMediana(w), correlacao: correlacao(normalizar(w), curvaSP) };
  });
  const ab7 = agentes[0];
  return {
    fonte: 'InfoDengue, São Paulo (geocódigo 3550308), casos notificados de dengue por semana epidemiológica',
    limiarEpidemica: LIMIAR_EPIDEMICA,
    temporadas: porTemporada,
    epidemicas: {
      temporadas: ep.map(t => t.rotulo),
      semanaDoPico: { min: Math.min(...picos), max: Math.max(...picos), mediana: curvaMediana([...picos.map(p => [p])])[0] },
      semanaMediana: { min: Math.min(...medianas), max: Math.max(...medianas) },
    },
    estoques: { semanaDoPico: semanaDoPico(sd1), semanaMediana: semanaMediana(sd1), correlacao: correlacao(normalizar(sd1), curvaSP) },
    agentes,
    agentesSemente7: ab7,
    curvas: { saoPaulo: curvaSP, estoques: normalizar(sd1), agentes: normalizar(rodarAgentes(PADRAO, 52).weekly) },
  };
}

/** Número reprodutivo no começo (agosto) e o maior valor do primeiro ano, no modelo de estoques. */
export function limiar() {
  const sd = rodarEstoques(PADRAO, 52);
  const maior = Math.max(...sd.rt);
  return { inicio: sd.rt[0], maiorPrimeiroAno: maior, semanaDoMaior: sd.rt.indexOf(maior) };
}
