// Dengue: humanos e mosquitos, o mesmo fenômeno em dois paradigmas lado a lado.
// 1. Modelo de estoques e fluxos (dinâmica de sistemas, na linha de Ross e Macdonald).
// 2. Modelo baseado em agentes: pessoas em casas numa grade e mosquitos individuais.
// Os dois usam os mesmos parâmetros. Uma cidade inventada de 4.800 pessoas; o tempo começa em 1º de agosto.
//
// Este arquivo é o núcleo do modelo, sem nada de página web. É a base da simulação de dengue que
// vai entrar na plataforma stochastica (https://stochastica.xyz.br): com os mesmos parâmetros e a
// mesma semente, os números serão os mesmos.
//
// Escrito só com sintaxe TypeScript que o Node apaga sozinho (sem enum nem parâmetros de construtor
// com modificador), para rodar com `node arquivo.ts` a partir do Node 22.18, sem compilar.

/** Gerador de números pseudoaleatórios de Park e Miller (1988). Mesma semente, mesma sequência. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; }
  next(): number { this.s = (this.s * 16807) % 2147483647; return (this.s - 1) / 2147483646; }
  int(n: number): number { return Math.floor(this.next() * n); }
  normal(): number { // Box-Muller
    const u = Math.max(1e-12, this.next()), v = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
}

/** O que o usuário controla. */
export interface DengueParams {
  /** Diferença de chuva entre o verão e o inverno, de 0 a 1 (amplitude da sazonalidade). */
  rain: number;
  /** Temperatura média, em °C. Muda o tempo que o vírus leva para amadurecer no mosquito. */
  temp: number;
  /** Parte dos criadouros eliminada, de 0 a 1. */
  elim: number;
  /** Parte das pessoas que passa o dia numa casa sorteada da cidade, de 0 a 1. Só no modelo de agentes. */
  circ: number;
  /** Semente do sorteio. Só no modelo de agentes; o de estoques é determinístico. */
  seed: number;
  /** Pessoas infectadas no início. Padrão 2 (valor previsto, fixo, na plataforma). */
  infectadosIniciais?: number;
}

/** Valores de partida (os mesmos previstos para a plataforma). */
export const PADRAO: DengueParams = { rain: 0.8, temp: 26, elim: 0, circ: 0.3, seed: 7 };

/** Parâmetros fixos. Ilustrativos, escolhidos para uma cidade didática; não foram calibrados com dados. */
export const DG = {
  N: 4800, grid: 40, perHouse: 3,
  a: 0.3,       // picadas por mosquito por dia
  b: 0.35,      // chance de uma picada de mosquito infectante infectar a pessoa
  c: 0.35,      // chance de um mosquito se infectar ao picar uma pessoa infectada
  gamma: 1 / 7, // uma pessoa transmite por cerca de 7 dias
  mu: 1 / 14,   // um mosquito adulto vive cerca de 14 dias
  m0: 2,        // mosquitos por pessoa, na média do ano
  imp: 0.1,     // infecções que chegam de fora, por dia
  peakDay: 170, // a chuva que cria criadouros chega ao máximo em meados de janeiro (dia 170 a partir de 1º de agosto)
  weeks: 156,   // três anos
  fly: 0.3,     // chance de um mosquito voar para uma casa vizinha num dia (só agentes)
};

/** Período de incubação extrínseco (dias): o calor encurta o tempo até o vírus chegar à saliva do mosquito. */
export function dengueEip(temp: number) { return Math.max(6, Math.min(16, 10 - 0.8 * (temp - 26))); }

/** Capacidade de suporte de mosquitos no dia t: chuva sazonal vezes os criadouros que sobram. */
export function dengueK(p: DengueParams, t: number) {
  return DG.N * DG.m0 * (1 - p.elim) * Math.max(0, 1 + p.rain * Math.cos(2 * Math.PI * (t - DG.peakDay) / 365));
}

/** Número reprodutivo efetivo: quantas novas infecções humanas cada infecção gera, passando pelos mosquitos,
 *  se as condições de agora durassem (Ross-Macdonald, com sobrevivência durante a incubação 1/(1+τμ)). */
export function dengueR(mosqPerPerson: number, temp: number, susceptibleShare: number) {
  const tau = dengueEip(temp);
  return mosqPerPerson * DG.a * DG.a * DG.b * DG.c / (DG.gamma * DG.mu) / (1 + tau * DG.mu) * susceptibleShare;
}

/** Modelo de estoques e fluxos, integrado por Euler com passo de 6 horas. */
export class DengueSD {
  p: DengueParams;
  Sm: number; Em = 0; Im = 0; Sh: number; Ih: number; Rh = 0;
  /** Infecções humanas novas em cada semana. */
  weekly: number[] = [];
  /** Número reprodutivo no início e no fim de cada semana. */
  rt: number[] = [];
  private inc = 0;
  constructor(p: DengueParams) {
    this.p = p;
    const i0 = p.infectadosIniciais ?? 2;
    this.Sm = dengueK(p, 0); this.Ih = i0; this.Sh = DG.N - i0;
    this.rt.push(this.r());
  }
  mosq() { return this.Sm + this.Em + this.Im; }
  r() { return dengueR(this.mosq() / DG.N, this.p.temp, this.Sh / DG.N); }
  week(day0: number) {
    const dt = 0.25, tau = dengueEip(this.p.temp), N = DG.N;
    for (let t = day0; t < day0 + 7 - 1e-9; t += dt) {
      const k = dengueK(this.p, t);
      const nm = DG.a * DG.c * this.Ih / N * this.Sm;
      const nh = (DG.a * DG.b * this.Im / N + DG.imp / N) * this.Sh;
      this.Sm += dt * (DG.mu * k - nm - DG.mu * this.Sm);
      this.Em += dt * (nm - this.Em / tau - DG.mu * this.Em);
      this.Im += dt * (this.Em / tau - DG.mu * this.Im);
      this.Sh -= dt * nh; this.Ih += dt * (nh - DG.gamma * this.Ih); this.Rh += dt * DG.gamma * this.Ih;
      this.inc += dt * nh;
    }
    this.weekly.push(this.inc); this.inc = 0; this.rt.push(this.r());
  }
  /** Chega outro tipo de vírus: quem estava imune volta a poder se infectar. */
  newVirus() { this.Sh += this.Rh; this.Rh = 0; }
  everInfected() { return this.Rh + this.Ih; }
}

/** Modelo baseado em agentes: 4.800 pessoas em 1.600 casas (grade 40 x 40) e cada mosquito um indivíduo. */
export class DengueABM {
  p: DengueParams;
  H: number;
  /** Estado de cada pessoa: 0 pode se infectar, 1 infectada, 2 imune. */
  human: Uint8Array;
  home: Int32Array;
  /** Casa e estado de cada mosquito: 0 pode se infectar, 1 vírus amadurecendo, 2 transmite. */
  mh: Int32Array; ms: Uint8Array; nm = 0;
  weekly: number[] = [];
  everInf = 0;
  private loc: Int32Array; private cnt: Int32Array; private occ: Int32Array;
  private rng: Rng; private inc = 0;
  constructor(p: DengueParams) {
    this.p = p;
    const G = DG.grid; this.H = G * G;
    this.human = new Uint8Array(DG.N); this.home = new Int32Array(DG.N);
    for (let i = 0; i < DG.N; i++) this.home[i] = Math.floor(i / DG.perHouse);
    this.mh = new Int32Array(60000); this.ms = new Uint8Array(60000);
    this.loc = new Int32Array(DG.N); this.cnt = new Int32Array(this.H + 1); this.occ = new Int32Array(DG.N);
    this.rng = new Rng(p.seed);
    const k0 = Math.round(dengueK(p, 0));
    for (let i = 0; i < k0; i++) this.addMosq(this.rng.int(this.H));
    const i0 = p.infectadosIniciais ?? 2;
    for (let k = 0; k < i0; k++) this.infect(this.rng.int(DG.N));
  }
  private addMosq(h: number) { if (this.nm < this.mh.length) { this.mh[this.nm] = h; this.ms[this.nm] = 0; this.nm++; } }
  private infect(i: number) { if (this.human[i] === 0) { this.human[i] = 1; this.inc++; this.everInf++; } }
  private poisson(l: number) {
    if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * this.rng.normal()));
    const L = Math.exp(-l); let k = 0, q = 1;
    do { k++; q *= this.rng.next(); } while (q > L);
    return k - 1;
  }
  /** Um dia. A ordem dos sorteios importa para a reprodutibilidade: não mude sem atualizar os resultados. */
  day(d: number) {
    const G = DG.grid, H = this.H, r = this.rng, cnt = this.cnt, occ = this.occ, loc = this.loc;
    // Onde cada pessoa passa o dia: em casa ou numa casa sorteada da cidade.
    cnt.fill(0);
    for (let i = 0; i < DG.N; i++) { loc[i] = r.next() < this.p.circ ? r.int(H) : this.home[i]; cnt[loc[i] + 1]++; }
    for (let h = 0; h < H; h++) cnt[h + 1] += cnt[h];
    const fill = cnt.slice(0, H);
    for (let i = 0; i < DG.N; i++) occ[fill[loc[i]]++] = i;
    const pe = 1 / dengueEip(this.p.temp), bitten: number[] = [];
    for (let j = 0; j < this.nm; j++) {
      if (this.ms[j] === 1 && r.next() < pe) this.ms[j] = 2;
      if (r.next() < DG.a) { // pica uma das pessoas que estão na casa
        const h = this.mh[j], c = cnt[h + 1] - cnt[h];
        if (c > 0) {
          const who = occ[cnt[h] + r.int(c)];
          if (this.ms[j] === 2 && this.human[who] === 0 && r.next() < DG.b) bitten.push(who);
          else if (this.ms[j] === 0 && this.human[who] === 1 && r.next() < DG.c) this.ms[j] = 1;
        }
      }
      if (r.next() < DG.fly) { // voa para uma casa vizinha (na borda, fica onde está)
        const h = this.mh[j], x = h % G, y = (h - x) / G, dir = r.int(4);
        const nx = dir === 0 ? Math.max(0, x - 1) : dir === 1 ? Math.min(G - 1, x + 1) : x;
        const ny = dir === 2 ? Math.max(0, y - 1) : dir === 3 ? Math.min(G - 1, y + 1) : y;
        this.mh[j] = ny * G + nx;
      }
      // Morre no fim do dia; o último mosquito da lista toma o lugar e também é processado neste dia.
      if (r.next() < DG.mu) { this.nm--; this.mh[j] = this.mh[this.nm]; this.ms[j] = this.ms[this.nm]; j--; }
    }
    // Mosquitos novos nascem nos criadouros, espalhados pela cidade; começam a picar no dia seguinte.
    const born = this.poisson(DG.mu * dengueK(this.p, d));
    for (let k = 0; k < born; k++) this.addMosq(r.int(H));
    for (let i = 0; i < DG.N; i++) if (this.human[i] === 1 && r.next() < DG.gamma) this.human[i] = 2;
    if (r.next() < DG.imp) bitten.push(r.int(DG.N));
    for (const who of bitten) this.infect(who);
  }
  week(day0: number) { for (let d = day0; d < day0 + 7; d++) this.day(d); this.weekly.push(this.inc); this.inc = 0; }
  newVirus() { for (let i = 0; i < DG.N; i++) if (this.human[i] === 2) this.human[i] = 0; }
  infectedMosq() { let n = 0; for (let j = 0; j < this.nm; j++) if (this.ms[j] === 2) n++; return n; }
}

/** Os dois modelos andando juntos, uma semana por passo. */
export class Dengue {
  p: DengueParams;
  tick = 0; done = false;
  sd: DengueSD; abm: DengueABM;
  constructor(p: DengueParams) { this.p = p; this.sd = new DengueSD(p); this.abm = new DengueABM(p); }
  step() {
    if (this.done) return;
    this.sd.week(this.tick * 7); this.abm.week(this.tick * 7);
    this.tick++;
    if (this.tick >= DG.weeks) this.done = true;
  }
  newVirus() { this.sd.newVirus(); this.abm.newVirus(); }
}

/** Infecções em cada um dos três anos (de agosto a julho, 52 semanas cada). */
export function summerTotals(weekly: number[]) {
  return [0, 1, 2].map(y => weekly.slice(y * 52, y * 52 + 52).reduce((s, v) => s + v, 0));
}

/** Próxima semente (Park-Miller com multiplicador 48271); é a regra prevista para o botão "Nova cidade" da plataforma. */
export function proximaSemente(seed: number) { return (seed * 48271) % 2147483647; }
