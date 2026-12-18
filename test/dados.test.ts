// Testes da comparação com os dados do InfoDengue (São Paulo): conferem os números citados no README.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  lerInfoDengue, temporadas, semanaDoPico, semanaMediana, razaoPicoBase, normalizar, curvaMediana, correlacao,
} from '../src/dados.ts';
import * as X from '../src/experimentos.ts';

test('o arquivo de dados é o desta versão (baixado em 18/12/2026)', () => {
  const sha = createHash('sha256').update(X.dadosSaoPaulo()).digest('hex');
  assert.equal(sha, '74b4fa31a00c060d3006f5c5f2a87daa98d0535c4a733697b42808fd236e8960');
  const s = lerInfoDengue(X.dadosSaoPaulo());
  assert.equal(s.length, 676);
  assert.equal(s[0].data, '2013-12-29');
  assert.equal(s[s.length - 1].se, 202649);
});

test('funções de forma em exemplos pequenos', () => {
  assert.equal(semanaDoPico([1, 5, 3]), 2);
  assert.equal(semanaMediana([1, 1, 1, 1]), 2);
  assert.equal(razaoPicoBase([...new Array(13).fill(2), 20]), 10);
  assert.deepEqual(normalizar([1, 4, 2]), [0.25, 1, 0.5]);
  assert.deepEqual(curvaMediana([[1, 2], [3, 4], [5, 0]]), [3, 2]);
  assert.ok(Math.abs(correlacao([1, 2, 3], [2, 4, 6]) - 1) < 1e-12);
  assert.throws(() => lerInfoDengue('a,b\n1,2'));
});

test('12 temporadas completas, de 2014/15 a 2025/26; as incompletas ficam de fora', () => {
  const ts = temporadas(lerInfoDengue(X.dadosSaoPaulo()));
  assert.equal(ts.length, 12);
  assert.equal(ts[0].rotulo, '2014/15');
  assert.equal(ts[ts.length - 1].rotulo, '2025/26');
  for (const t of ts) assert.equal(t.casos.length, 52);
});

test('7 temporadas epidêmicas, com pico entre as semanas 33 e 40', () => {
  const r = X.comparacaoInfoDengue();
  assert.deepEqual(r.epidemicas.temporadas, ['2014/15', '2018/19', '2020/21', '2021/22', '2022/23', '2023/24', '2024/25']);
  assert.deepEqual(r.epidemicas.semanaDoPico, { min: 33, max: 40, mediana: 39 });
  assert.deepEqual(r.epidemicas.semanaMediana, { min: 33, max: 40 });
});

test('o primeiro ano do modelo tem pico e metade dos casos dentro da faixa de São Paulo', () => {
  const r = X.comparacaoInfoDengue();
  assert.equal(r.estoques.semanaDoPico, 38);
  assert.equal(r.estoques.semanaMediana, 37);
  assert.equal(Math.round(r.estoques.correlacao * 100), 97);
  assert.equal(r.agentesSemente7.semanaDoPico, 38);
  assert.equal(Math.round(r.agentesSemente7.correlacao * 100), 93);
  const cs = r.agentes.map(a => Math.round(a.correlacao * 100));
  assert.equal(Math.min(...cs), 31);
  assert.equal(Math.max(...cs), 96);
});
