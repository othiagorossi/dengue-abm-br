// Testes: conferem que o código produz os números citados no README.
// Uso: node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DG, PADRAO, Rng, dengueEip, dengueR, summerTotals, proximaSemente } from '../src/modelo.ts';
import * as X from '../src/experimentos.ts';

test('o gerador é reprodutível', () => {
  const a = new Rng(7), b = new Rng(7);
  for (let i = 0; i < 1000; i++) assert.equal(a.next(), b.next());
  assert.equal(proximaSemente(7), 337897);
});

test('incubação no mosquito: 10 dias a 26 °C, mais curta no calor, entre 6 e 16 dias', () => {
  assert.equal(dengueEip(26), 10);
  assert.ok(Math.abs(dengueEip(29) - 7.6) < 1e-9);
  assert.equal(dengueEip(40), 6);
  assert.equal(dengueEip(10), 16);
});

test('limiar: abaixo de 1 em agosto, acima de 1 no verão do primeiro ano', () => {
  const l = X.limiar();
  assert.ok(l.inicio < 1);
  assert.ok(l.maiorPrimeiroAno > 1);
  // Com 2 mosquitos por pessoa, todos suscetíveis e 26 °C, cada infecção geraria cerca de 1,26.
  assert.ok(Math.abs(dengueR(2, 26, 1) - 1.26) < 0.01);
});

test('valores de partida, estoques: 2.247, 106 e 70 infecções por ano, pico na semana 38', () => {
  const sd = X.rodarEstoques(PADRAO);
  assert.deepEqual(summerTotals(sd.weekly).map(Math.round), [2247, 106, 70]);
  assert.equal(sd.weekly.indexOf(Math.max(...sd.weekly)) + 1, 38);
});

test('valores de partida, agentes com a semente 7: 1.366, 153 e 34 infecções por ano', () => {
  const abm = X.rodarAgentes(PADRAO);
  assert.deepEqual(summerTotals(abm.weekly), [1366, 153, 34]);
});

test('a mesma semente repete a corrida; outra semente muda', () => {
  const a = X.rodarAgentes(PADRAO, 30).weekly, b = X.rodarAgentes(PADRAO, 30).weekly;
  const c = X.rodarAgentes({ ...PADRAO, seed: proximaSemente(7) }, 30).weekly;
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('eliminar 30% dos criadouros encolhe o primeiro ano: 2.247 para 417 (estoques), 1.366 para 415 (agentes)', () => {
  const r = X.eliminarCriadouros(0.3);
  assert.deepEqual(r.estoques, { sem: 2247, com: 417 });
  assert.deepEqual(r.agentes, { sem: 1366, com: 415 });
});

test('vírus novo na semana 52: segundo ano com 2.556 infecções contra 106 (estoques)', () => {
  const r = X.virusNovo(52);
  assert.deepEqual(r.estoquesSegundoAno, { semVirus: 106, comVirus: 2556 });
  assert.deepEqual(r.agentesSegundoAno, { semVirus: 153, comVirus: 962 });
});

test('29 °C: primeiro ano maior nos dois modelos e pico dos estoques duas semanas antes', () => {
  const r = X.maisCalor(29);
  assert.deepEqual(r.estoques.primeiroAno, { a26: 2247, quente: 3209 });
  assert.deepEqual(r.estoques.picoSemana, { a26: 38, quente: 36 });
  assert.deepEqual(r.agentes.primeiroAno, { a26: 1366, quente: 2043 });
});

test('todos em casa: o modelo de agentes infecta menos gente nos 5 sorteios', () => {
  const r = X.todosEmCasa(5);
  for (const s of r) assert.ok(s.emCasa < s.circulando, `semente ${s.seed}`);
  assert.equal(Math.round(r[0].emCasa * 1000), 158);
  assert.equal(Math.round(r[0].circulando * 1000), 324);
});

test('chuva constante e 50 infectados: os estoques crescem de 4 para 42 por semana; os agentes não crescem no mesmo ritmo', () => {
  const r = X.crescimentoInicial(30);
  assert.equal(r.estoques[0], 4);
  assert.equal(r.estoques[29], 42);
  for (let i = 1; i < 30; i++) assert.ok(r.estoques[i] >= r.estoques[i - 1]);
  // Nos agentes, a semana 1 inclui os 50 infectados do início.
  assert.equal(r.agentes[0], 57);
  const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  assert.ok(media(r.agentes.slice(25)) < media(r.estoques.slice(25)));
});

test('a cidade tem 4.800 pessoas em 1.600 casas', () => {
  assert.equal(DG.N, 4800);
  assert.equal(DG.grid * DG.grid * DG.perHouse, DG.N);
});
