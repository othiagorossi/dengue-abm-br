// Dados reais para comparar a FORMA da curva do modelo: casos semanais de dengue notificados
// em São Paulo (SP), publicados pelo InfoDengue (Fiocruz e FGV). O modelo não usa estes dados
// para nada além da comparação: não há calibração.
//
// Sem dependências e sem nada do Node: as funções recebem o texto do CSV, para poderem rodar
// também no navegador (na plataforma stochastica).

/** Uma linha do arquivo dados/infodengue-sao-paulo.csv. */
export interface SemanaInfoDengue {
  /** Primeiro dia (domingo) da semana epidemiológica, AAAA-MM-DD. */
  data: string;
  /** Semana epidemiológica, AAAASS. */
  se: number;
  /** Casos notificados na semana (coluna `casos` do InfoDengue). */
  casos: number;
  /** Casos estimados pelo InfoDengue, corrigindo o atraso de notificação (coluna `casos_est`). */
  casosEst: number;
}

/** Colunas do arquivo, na ordem. */
export const COLUNAS = ['data_iniSE', 'SE', 'casos', 'casos_est'];

/** Lê o CSV gravado por scripts/baixar-infodengue.ts. */
export function lerInfoDengue(csv: string): SemanaInfoDengue[] {
  const linhas = csv.trim().split(/\r?\n/);
  if (linhas[0] !== COLUNAS.join(',')) throw new Error(`cabeçalho inesperado: ${linhas[0]}`);
  return linhas.slice(1).map(l => {
    const [data, se, casos, casosEst] = l.split(',');
    return { data, se: Number(se), casos: Number(casos), casosEst: Number(casosEst) };
  });
}

/** Uma temporada completa, de agosto a julho, no mesmo calendário do modelo. */
export interface Temporada {
  /** Ano em que a temporada começa (agosto). */
  inicio: number;
  /** Por exemplo, "2023/24". */
  rotulo: string;
  /** Casos notificados nas semanas 1 a 52 da temporada. */
  casos: number[];
}

/**
 * Agrupa as semanas em temporadas de agosto a julho, como os anos do modelo.
 * A semana 1 da temporada é a que começa entre 1º e 7 de agosto; a semana s começa 7·(s − 1) a 7·(s − 1) + 6 dias depois
 * de 1º de agosto. Uma 53ª semana, quando existe, fica de fora, porque o ano do modelo tem 52 semanas.
 * Só entram temporadas com as 52 semanas presentes.
 */
export function temporadas(semanas: SemanaInfoDengue[]): Temporada[] {
  const porAno = new Map<number, (number | undefined)[]>();
  for (const s of semanas) {
    const [a, m] = s.data.split('-').map(Number);
    const inicio = m >= 8 ? a : a - 1;
    const w = Math.floor((Date.parse(s.data) - Date.UTC(inicio, 7, 1)) / 864e5 / 7);
    if (w < 0 || w >= 52) continue;
    if (!porAno.has(inicio)) porAno.set(inicio, new Array(52).fill(undefined));
    const v = porAno.get(inicio)!;
    if (v[w] !== undefined) throw new Error(`semana repetida na temporada ${inicio}: ${s.data}`);
    v[w] = s.casos;
  }
  const out: Temporada[] = [];
  for (const [inicio, v] of [...porAno].sort((x, y) => x[0] - y[0])) {
    if (v.some(x => x === undefined)) continue;
    out.push({ inicio, rotulo: `${inicio}/${String((inicio + 1) % 100).padStart(2, '0')}`, casos: v as number[] });
  }
  return out;
}

/** Semana do pico, contando a partir de 1 (a primeira, se houver empate). */
export function semanaDoPico(v: number[]) { return v.indexOf(Math.max(...v)) + 1; }

/** Semana em que a temporada chega à metade dos casos, contando a partir de 1. */
export function semanaMediana(v: number[]) {
  const total = v.reduce((s, x) => s + x, 0);
  let acc = 0;
  for (let i = 0; i < v.length; i++) { acc += v[i]; if (acc >= total / 2) return i + 1; }
  return v.length;
}

/** Quantas vezes o pico supera a média das semanas 1 a 13 (agosto a outubro). */
export function razaoPicoBase(v: number[]) {
  const base = v.slice(0, 13).reduce((s, x) => s + x, 0) / 13;
  return Math.max(...v) / base;
}

/** Temporada epidêmica: o pico passa de `limiar` vezes o nível de agosto a outubro. */
export const LIMIAR_EPIDEMICA = 5;

/** Curva dividida pelo próprio pico: só a forma, sem o tamanho. */
export function normalizar(v: number[]) { const m = Math.max(...v); return v.map(x => x / m); }

/** Mediana, semana a semana, de várias curvas do mesmo tamanho. */
export function curvaMediana(curvas: number[][]) {
  return curvas[0].map((_, i) => {
    const xs = curvas.map(c => c[i]).sort((a, b) => a - b), n = xs.length;
    return n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1] + xs[n / 2]) / 2;
  });
}

/** Correlação de Pearson entre duas séries do mesmo tamanho. */
export function correlacao(a: number[], b: number[]) {
  const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return sab / Math.sqrt(saa * sbb);
}
