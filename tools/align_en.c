/* A text and its translation, paragraph by paragraph: where may each paragraph be cut, so that every piece still has its own translation?
   (tools/build_yerushalmi.py). It learns which words of the one go with which of the other — first from the paragraphs, then from the pieces it is
   sure of —, and then gives the chance that a cut is right after each sentence.
   In: a paragraph a line, its sentences between |, its words by number, a tab, and the translation the same.
   Out: a line for each: "i:j:chance" — after its i-th sentence, and the j-th of the translation.
   gcc -O2 -o align_en align_en.c -lm;  align_en corpus.txt cuts.txt */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
typedef struct { int n, m, *hs, *es, *h, *e; } Seg;                 /* hs[k] … hs[k+1]: the words of sentence k */
typedef struct { int h0, h1, e0, e1, s; } Unit;
static Seg *S; static Unit *U; static int NS = 0, NU = 0, VH = 0, VE = 0;
static uint64_t *P; static size_t NP; static double *T1, *T2, *C1, *C2, *nullH, *nullE;      /* T1: a word given one of the translation's; T2: the other way */
static int cmp(const void *a, const void *b) { uint64_t x = *(uint64_t *)a, y = *(uint64_t *)b; return x < y ? -1 : x > y; }
static long find(int h, int e) { uint64_t k = ((uint64_t)h << 32) | (uint32_t)e; size_t lo = 0, hi = NP; while (lo < hi) { size_t c = (lo + hi) / 2; if (P[c] < k) lo = c + 1; else hi = c; } return lo < NP && P[lo] == k ? (long)lo : -1; }
static int *parse(char *s, int *ns, int **off) {
  int cap = 64, n = 0, ks = 0, oc = 16, *w = malloc(cap * 4), *o = malloc(oc * 4), any = 0; o[ks++] = 0;
  for (char *p = s;;) {
    if (*p >= '0' && *p <= '9') { int v = strtol(p, &p, 10); if (n == cap) { cap *= 2; w = realloc(w, cap * 4); } w[n++] = v; any = 1; }
    else if (*p == '|') { if (ks + 2 >= oc) { oc *= 2; o = realloc(o, oc * 4); } o[ks++] = n; p++; any = 1; }
    else if (!*p) { if (any) o[ks++] = n; break; }
    else p++;
  }
  *ns = ks - 1; *off = o; return w;
}
static void learn(int times) {
  for (int r = 0; r < times; r++) {
    memset(C1, 0, NP * 8); memset(C2, 0, NP * 8); double *cH = calloc(VH + 1, 8), *cE = calloc(VE + 1, 8), *zH = calloc(VH + 1, 8), *zE = calloc(VE + 1, 8), zh = 0, ze = 0;
    for (int u = 0; u < NU; u++) {
      Seg *s = &S[U[u].s]; int a = U[u].h0, c = U[u].e0, nh = U[u].h1 - a, ne = U[u].e1 - c; if (!nh || !ne) continue;
      long *ix = malloc((size_t)nh * ne * sizeof(long)); double *sh = malloc(nh * 8), *se = calloc(ne, 8);
      for (int i = 0; i < nh; i++) { double q = .2 * nullH[s->h[a + i]]; for (int j = 0; j < ne; j++) { long k = find(s->h[a + i], s->e[c + j]); ix[(size_t)i * ne + j] = k; if (k >= 0) { q += T1[k]; se[j] += T2[k]; } } sh[i] = q; }
      for (int j = 0; j < ne; j++) se[j] += .2 * nullE[s->e[c + j]];
      for (int i = 0; i < nh; i++) { double z = .2 * nullH[s->h[a + i]] / (sh[i] + 1e-30); zH[s->h[a + i]] += z; zh += z; for (int j = 0; j < ne; j++) { long k = ix[(size_t)i * ne + j]; if (k < 0) continue; double p = T1[k] / (sh[i] + 1e-30), q = T2[k] / (se[j] + 1e-30); C1[k] += p; cE[s->e[c + j]] += p; C2[k] += q; cH[s->h[a + i]] += q; } }
      for (int j = 0; j < ne; j++) { double z = .2 * nullE[s->e[c + j]] / (se[j] + 1e-30); zE[s->e[c + j]] += z; ze += z; }
      free(ix); free(sh); free(se);
    }
    /* (a little taken off each, so that two words met once or twice aren't held to go together) */
    for (size_t k = 0; k < NP; k++) { int h = P[k] >> 32, e = (uint32_t)P[k]; T1[k] = (C1[k] > .15 ? C1[k] - .15 : C1[k] * .05) / (cE[e] + 1.5); T2[k] = (C2[k] > .15 ? C2[k] - .15 : C2[k] * .05) / (cH[h] + 1.5); }
    for (int h = 1; h <= VH; h++) nullH[h] = (zH[h] + .01) / (zh + .01 * VH); for (int e = 1; e <= VE; e++) nullE[e] = (zE[e] + .01) / (ze + .01 * VE);
    free(cH); free(cE); free(zH); free(zE);
  }
}
#define MI 5                                                          /* sentences in a piece: up to so many, */
#define MJ 9                                                          /* and up to so many of the translation's */
static const double W = .55;                                          /* (words don't stand each by itself: what they say together counts for less) */
static double lens(int a, int b) { double x = (b - 1.62 * a) / sqrt(4. * (a + b / 1.62) / 2 + 4); return -.5 * x * x; }
#define NO -1e300
#define ADD(p, q) ((p) < -1e200 ? (q) : (p) > (q) ? (p) + log1p(exp((q) - (p))) : (q) + log1p(exp((p) - (q))))
int main(int ac, char **av) {
  FILE *f = fopen(av[1], "r"); if (ac < 3 || !f) return 1; char *line = NULL; size_t cap = 0; ssize_t l; int cs = 0;
  while ((l = getline(&line, &cap, f)) > 0) {
    if (line[l - 1] == '\n') line[l - 1] = 0; char *t = strchr(line, '\t'); if (!t) continue; *t = 0; if (NS == cs) { cs = cs ? cs * 2 : 4096; S = realloc(S, cs * sizeof(Seg)); }
    Seg *s = &S[NS++]; s->h = parse(line, &s->n, &s->hs); s->e = parse(t + 1, &s->m, &s->es);
    for (int i = 0; s->n && i < s->hs[s->n]; i++) if (s->h[i] > VH) VH = s->h[i]; for (int i = 0; s->m && i < s->es[s->m]; i++) if (s->e[i] > VE) VE = s->e[i];
  }
  /* the pairs met in two paragraphs at least */
  size_t tot = 0, na = 0; for (int i = 0; i < NS; i++) if (S[i].n && S[i].m) tot += (size_t)S[i].hs[S[i].n] * S[i].es[S[i].m]; P = malloc(tot * 8 + 8); char *seen = calloc(VE + 1, 1), *sew = calloc(VH + 1, 1);
  for (int i = 0; i < NS; i++) {
    Seg *s = &S[i]; if (!s->n || !s->m) continue; int nh = s->hs[s->n], ne = s->es[s->m], *hh = malloc(nh * 4 + 4), *ee = malloc(ne * 4 + 4), k = 0, q = 0;
    for (int a = 0; a < nh; a++) if (!sew[s->h[a]]) { sew[s->h[a]] = 1; hh[k++] = s->h[a]; } for (int a = 0; a < ne; a++) if (!seen[s->e[a]]) { seen[s->e[a]] = 1; ee[q++] = s->e[a]; }
    for (int a = 0; a < k; a++) sew[hh[a]] = 0; for (int a = 0; a < q; a++) seen[ee[a]] = 0; for (int a = 0; a < k; a++) for (int b = 0; b < q; b++) P[na++] = ((uint64_t)hh[a] << 32) | (uint32_t)ee[b]; free(hh); free(ee);
  }
  qsort(P, na, 8, cmp); for (size_t i = 0; i < na;) { size_t j = i; uint64_t v = P[i]; while (j < na && P[j] == v) j++; if (j - i >= 2) P[NP++] = v; i = j; } fprintf(stderr, "%d paragraphs, %zu pairs of words\n", NS, NP);
  T1 = malloc(NP * 8); T2 = malloc(NP * 8); C1 = malloc(NP * 8); C2 = malloc(NP * 8); nullH = malloc((VH + 1) * 8); nullE = malloc((VE + 1) * 8);
  for (size_t k = 0; k < NP; k++) T1[k] = T2[k] = 1e-3; for (int i = 0; i <= VH; i++) nullH[i] = 1e-4; for (int i = 0; i <= VE; i++) nullE[i] = 1e-4;
  int units = 0; for (int i = 0; i < NS; i++) units += S[i].n + 1; U = malloc(sizeof(Unit) * units); for (int i = 0; i < NS; i++) if (S[i].n && S[i].m) U[NU++] = (Unit){0, S[i].hs[S[i].n], 0, S[i].es[S[i].m], i};
  learn(5);
  for (int R = 0; R < 3; R++) {
    int last = R == 2, nu = 0; FILE *o = last ? fopen(av[2], "w") : NULL; Unit *V = malloc(sizeof(Unit) * units); double cuts = 0;
    for (int x = 0; x < NS; x++) {
      Seg *s = &S[x]; int n = s->n, m = s->m; if (!n || !m) { if (o) fprintf(o, "\n"); continue; } int nh = s->hs[n], ne = s->es[m]; size_t m1 = m + 1, n1 = n + 1;
      /* what each sentence of the other gives a word: added up along the sentences */
      double *a = calloc(nh * m1 + 1, 8), *b = calloc(ne * n1 + 1, 8);
      for (int i = 0; i < nh; i++) for (int j = 0; j < m; j++) { double q = 0; for (int k = s->es[j]; k < s->es[j + 1]; k++) { long z = find(s->h[i], s->e[k]); if (z >= 0) { q += T1[z]; } } a[i * m1 + j + 1] = a[i * m1 + j] + q; }
      for (int i = 0; i < ne; i++) for (int j = 0; j < n; j++) { double q = 0; for (int k = s->hs[j]; k < s->hs[j + 1]; k++) { long z = find(s->h[k], s->e[i]); if (z >= 0) q += T2[z]; } b[i * n1 + j + 1] = b[i * n1 + j] + q; }
      /* and how likely the words 0 … k are, given sentences j … j+dj of the other */
      double *A = calloc(m1 * MJ * (nh + 1), 8), *B0 = calloc(n1 * MI * (ne + 1), 8);
      for (int j = 0; j < m; j++) for (int d = 1; d <= MJ && j + d <= m; d++) { double *p = A + (j * MJ + d - 1) * (size_t)(nh + 1), le = s->es[j + d] - s->es[j]; for (int k = 0; k < nh; k++) p[k + 1] = p[k] + log((a[k * m1 + j + d] - a[k * m1 + j] + .2 * nullH[s->h[k]]) / (le + .2) + 1e-9); }
      for (int j = 0; j < n; j++) for (int d = 1; d <= MI && j + d <= n; d++) { double *p = B0 + (j * MI + d - 1) * (size_t)(ne + 1), lh = s->hs[j + d] - s->hs[j]; for (int k = 0; k < ne; k++) p[k + 1] = p[k] + log((b[k * n1 + j + d] - b[k * n1 + j] + .2 * nullE[s->e[k]]) / (lh + .2) + 1e-9); }
      size_t G = n1 * m1; double *F = malloc(G * 8), *B = malloc(G * 8), *sc = malloc(G * MI * (MJ + 1) * 8); for (size_t i = 0; i < G; i++) F[i] = B[i] = NO; F[0] = 0; B[G - 1] = 0;
#define AT(i, j) ((i) * m1 + (j))
#define SC(i, j, di, dj) sc[(AT(i, j) * MI + (di) - 1) * (MJ + 1) + (dj)]
      for (int i = 0; i <= n; i++) for (int j = 0; j <= m; j++) for (int di = 1; di <= MI; di++) for (int dj = 0; dj <= MJ; dj++) {
        double v = NO; if (i + di <= n && j + dj <= m) { int h0 = s->hs[i], h1 = s->hs[i + di], e0 = s->es[j], e1 = s->es[j + dj]; if (!dj) v = -14 - 4 * di; else { double *p = A + (j * MJ + dj - 1) * (size_t)(nh + 1), *q = B0 + (i * MI + di - 1) * (size_t)(ne + 1); v = W * .5 * (p[h1] - p[h0] + q[e1] - q[e0]) + lens(h1 - h0, e1 - e0) - .7 * (di - 1) - .7 * (dj - 1); } }
        SC(i, j, di, dj) = v; }
      for (int i = 0; i <= n; i++) for (int j = 0; j <= m; j++) { double z = F[AT(i, j)]; if (z < -1e200) continue; for (int di = 1; di <= MI; di++) for (int dj = 0; dj <= MJ; dj++) { double v = SC(i, j, di, dj); if (v < -1e200) continue; size_t t = AT(i + di, j + dj); double w = z + v; F[t] = ADD(F[t], w); } }
      for (int i = n; i >= 0; i--) for (int j = m; j >= 0; j--) for (int di = 1; di <= MI; di++) for (int dj = 0; dj <= MJ; dj++) { double v = SC(i, j, di, dj); if (v < -1e200) continue; double w = v + B[AT(i + di, j + dj)]; if (w < -1e200) continue; size_t t = AT(i, j); B[t] = ADD(B[t], w); }
      double Z = F[G - 1]; int pi = 0, pj = 0;
      if (Z < -1e200) { if (o) fprintf(o, "\n"); else V[nu++] = (Unit){0, nh, 0, ne, x}; }
      else {
        for (int i = 1; i <= n; i++) {
          int bj = -1; double bp = 0; for (int j = pj; j <= m; j++) { double p = exp(F[AT(i, j)] + B[AT(i, j)] - Z); if (p > bp) { bp = p; bj = j; } } if (i == n) { bj = m; bp = 1; }
          if (o) { if (i < n && bj >= 0 && bp > .5) { fprintf(o, "%d:%d:%.4f ", i, bj, bp); cuts++; } }
          else if (bp > .9 && (bj > pj || i == n)) { V[nu++] = (Unit){s->hs[pi], s->hs[i], s->es[pj], s->es[bj], x}; pi = i; pj = bj; cuts++; }
        }
        if (o) fprintf(o, "\n");
      }
      free(a); free(b); free(A); free(B0); free(F); free(B); free(sc);
    }
    fprintf(stderr, "%.0f places\n", cuts); if (!last) { memcpy(U, V, nu * sizeof(Unit)); NU = nu; learn(4); } else fclose(o); free(V);
  }
}
