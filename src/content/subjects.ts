export interface Subject {
  id: string; name: string
  /** A short sign shown on the subject's tile. */
  sign: string
  about: string
  group: 'shkolla' | 'teknologji' | 'biznes' | 'jeta'
  source: { name: string; url: string }
}
const Q = 'https://qsha.gov.al/wp-content/uploads/2026/10/'
const M = 'Programi i Maturës 2026–2027, QSHA', K = 'Kurrikula Bërthamë 6–9, ASCAP'
const CORE = 'https://www.ascap.edu.al/'

export const groups: { id: Subject['group']; name: string }[] = [
  { id: 'shkolla', name: 'Lëndët e shkollës' }, { id: 'teknologji', name: 'Teknologji' },
  { id: 'biznes', name: 'Ekonomi dhe biznes' }, { id: 'jeta', name: 'Për jetën' },
]
export const subjects: Subject[] = [
  { id: 'matematike', name: 'Matematikë', sign: 'x²', about: 'Nga thyesat te integrali', group: 'shkolla', source: { name: M, url: Q + 'MATEMATIKE-MSH-Gjimnaz-2026-2027.pdf' } },
  { id: 'gjuhe-shqipe', name: 'Gjuhë shqipe', sign: 'Ëë', about: 'Lexim, shkrim dhe gramatikë', group: 'shkolla', source: { name: M, url: Q + 'GJUHE-SHQIPE-DHE-LETERSI-MSH-Gjimnaz-2026-2027.pdf' } },
  { id: 'letersi', name: 'Letërsi', sign: '“ ”', about: 'Veprat e Maturës, nga Homeri te Kadare', group: 'shkolla', source: { name: M, url: Q + 'GJUHE-SHQIPE-DHE-LETERSI-MSH-Gjimnaz-2026-2027.pdf' } },
  { id: 'anglisht', name: 'Anglisht', sign: 'Hi!', about: 'Gramatikë, lexim dhe shkrim, me shpjegim shqip', group: 'shkolla', source: { name: M, url: Q + 'GJUHE-E-HUAJ-MSH-Gjimnaz-2026-2027.pdf' } },
  { id: 'fizike', name: 'Fizikë', sign: 'F=ma', about: 'Lëvizja, energjia, rryma, drita', group: 'shkolla', source: { name: M, url: Q + 'FIZIKE-MSH-2026-2027.pdf' } },
  { id: 'kimi', name: 'Kimi', sign: 'H₂O', about: 'Atomet, reaksionet, kimia organike', group: 'shkolla', source: { name: M, url: Q + 'KIMI-MSH-2026-2027.pdf' } },
  { id: 'biologji', name: 'Biologji', sign: 'ADN', about: 'Qeliza, trupi, trashëgimia', group: 'shkolla', source: { name: M, url: Q + 'BIOLOGJI-MSH-2026-2027.pdf' } },
  { id: 'histori', name: 'Histori', sign: '1912', about: 'Nga ilirët deri sot', group: 'shkolla', source: { name: M, url: Q + 'HISTORI-MSH-2026-2027.pdf' } },
  { id: 'gjeografi', name: 'Gjeografi', sign: 'N ↑', about: 'Toka, Shqipëria dhe bota', group: 'shkolla', source: { name: M, url: Q + 'GJEOGRAFI-MSH-2026-2027.pdf' } },
  { id: 'qytetari', name: 'Qytetari', sign: '§', about: 'Të drejtat, ligji dhe shteti', group: 'shkolla', source: { name: M, url: Q + 'QYTETARI-DHE-PSIKOLOGJI-MSH-2026-2027.pdf' } },
  { id: 'shoqeria', name: 'Psikologji, sociologji, filozofi', sign: 'Ψ', about: 'Si mendojmë dhe si jetojmë bashkë', group: 'shkolla', source: { name: M, url: Q + 'SOCIOLOGJI-FILOZOFI-MSH-2026-2027.pdf' } },
  { id: 'teknologji', name: 'Teknologji dhe TIK', sign: '</>', about: 'Siguria, interneti, programimi, AI', group: 'teknologji', source: { name: 'DigComp 3.0, Komisioni Evropian', url: 'https://joint-research-centre.ec.europa.eu/digcomp_en' } },
  { id: 'ekonomi', name: 'Ekonomi', sign: 'Lek', about: 'Tregu, paraja, taksat dhe shteti', group: 'biznes', source: { name: M, url: Q + 'EKONOMI-BERTHAME-MSH-2026-2027.pdf' } },
  { id: 'biznes', name: 'Biznes dhe sipërmarrje', sign: '+%', about: 'Nga ideja te klienti i parë', group: 'biznes', source: { name: 'EntreComp, Komisioni Evropian', url: 'https://joint-research-centre.ec.europa.eu/entrecomp-entrepreneurship-competence-framework_en' } },
  { id: 'jeta', name: 'Arte, shëndet dhe të mësuarit', sign: '♪', about: 'Muzikë, ngjyra, ndihma e parë, mësim i mençur', group: 'jeta', source: { name: K, url: CORE } },
]
export const subjectOf = (id: string) => subjects.find(s => s.id === id)
