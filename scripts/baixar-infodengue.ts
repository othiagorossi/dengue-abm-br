// Baixa de novo os casos semanais de dengue de São Paulo publicados pelo InfoDengue e regrava
// dados/infodengue-sao-paulo.csv, com as mesmas colunas e a mesma ordem (da semana mais antiga para a mais recente).
// Uso: node scripts/baixar-infodengue.ts [ano final]
//
// Atenção: o InfoDengue revisa os números das semanas recentes, então baixar de novo muda o arquivo e os
// resultados. O arquivo que acompanha cada versão publicada é o que vale para ela; depois de baixar, rode
// `node scripts/reproduzir.ts`, atualize o README e os testes e publique uma versão nova.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { COLUNAS } from '../src/dados.ts';

const GEOCODIGO = 3550308; // São Paulo (SP), código IBGE
const anoFinal = Number(process.argv[2] ?? new Date().getFullYear());
const url = 'https://info.dengue.mat.br/api/alertcity?' + new URLSearchParams({
  geocode: String(GEOCODIGO), disease: 'dengue', format: 'csv',
  ew_start: '1', ew_end: '53', ey_start: '2014', ey_end: String(anoFinal),
});

const resposta = await fetch(url);
if (!resposta.ok) throw new Error(`InfoDengue respondeu ${resposta.status}`);
const linhas = (await resposta.text()).trim().split(/\r?\n/);
const cab = linhas[0].split(',');
const idx = COLUNAS.map(c => { const i = cab.indexOf(c); if (i < 0) throw new Error(`coluna ${c} não veio`); return i; });
// A API devolve da semana mais recente para a mais antiga; o arquivo fica em ordem cronológica.
const corpo = linhas.slice(1).map(l => { const v = l.split(','); return idx.map(i => v[i]).join(','); }).reverse();
const csv = [COLUNAS.join(','), ...corpo].join('\n') + '\n';

const destino = new URL('../dados/infodengue-sao-paulo.csv', import.meta.url);
writeFileSync(destino, csv);
console.log(`Gravadas ${corpo.length} semanas de ${url}`);
console.log(`SHA-256: ${createHash('sha256').update(csv).digest('hex')}`);
