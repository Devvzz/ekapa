// Exercises with an answer that is known for sure. `right` is tested against the final answer after removing spaces.
export interface Case { id: string; grade: number; q: string; right: RegExp; work?: string; verdict?: 'right' | 'wrong' }
export const cases: Case[] = [
  { id: 'lineare', grade: 8, q: 'Zgjidh ekuacionin 5x − 7 = 3x + 9.', right: /x=8\b|^8$/ },
  { id: 'fuqia2', grade: 9, q: 'Zgjidh ekuacionin x² − 7x + 12 = 0.', right: /(?=.*3)(?=.*4)/ },
  { id: 'sistemi', grade: 9, q: 'Zgjidh sistemin: 2x + y = 11 dhe x − y = 1.', right: /(?=.*x=4)(?=.*y=3)|\(4[;,]3\)/ },
  { id: 'thyesa', grade: 6, q: 'Njehso 3/4 + 5/6 − 1/2.', right: /13\/12|1[ ]?1\/12|1,08/ },
  { id: 'perqindje', grade: 7, q: 'Një libër kushton 1 200 lekë. Çmimi ulet 15% dhe pastaj çmimi i ri rritet 10%. Sa kushton në fund?', right: /1\.?122/ },
  { id: 'pitagora', grade: 8, q: 'Diagonalja e një drejtkëndëshi është 13 cm dhe njëra brinjë 5 cm. Gjej syprinën.', right: /60/ },
  { id: 'probabilitet', grade: 9, q: 'Në një qese janë 4 topa të kuq dhe 6 blu. Nxjerrim dy topa pa i kthyer. Sa është probabiliteti që të dy të jenë të kuq?', right: /2\/15|0,13|13,3/ },
  { id: 'derivati', grade: 12, q: 'Gjej vlerën më të madhe të f(x) = −x² + 6x − 5.', right: /4/ },
  { id: 'logaritmi', grade: 11, q: 'Zgjidh ekuacionin log₂(x − 1) + log₂(x + 1) = 3.', right: /x=3\b|^3$/ },
  { id: 'fjale', grade: 7, q: 'Ana ka tre herë më shumë libra se Beni. Bashkë kanë 48 libra. Sa libra ka Ana?', right: /36/ },
  { id: 'shpejtesia', grade: 9, q: 'Një makinë niset nga prehja me nxitim 2 m/s². Çfarë rruge përshkon në sekondën e pestë (vetëm gjatë asaj sekonde)?', right: /9/ },
  { id: 'paralel', grade: 9, q: 'Rezistorët 6 Ω dhe 3 Ω lidhen paralel me një burim 12 V. Sa është rryma e përgjithshme?', right: /6/ },
  { id: 'moli', grade: 10, q: 'Sa gramë ujë formohen kur digjen plotësisht 4 g hidrogjen (H₂) me oksigjen të mjaftueshëm? M(H₂) = 2 g/mol, M(H₂O) = 18 g/mol.', right: /36/ },
  { id: 'genetika', grade: 9, q: 'Kryqëzohen dy bimë Aa × Aa. Sa përqind e pasardhësve pritet të kenë fenotipin recesiv?', right: /25/ },
  { id: 'gramatika', grade: 8, q: 'Gjej kryefjalën në fjalinë: “Mbrëmë në stadium luajtën shumë mirë djemtë e klasës sonë.”', right: /djemt/i },
  { id: 'historia', grade: 9, q: 'Në cilin vit dhe në cilin qytet u shpall pavarësia e Shqipërisë?', right: /1912.*vlor|vlor.*1912/i },
  { id: 'gabim-shenje', grade: 8, q: 'Zgjidh ekuacionin 3(x − 2) = 9.', work: '3x − 2 = 9\n3x = 11\nx = 11/3', right: /5/, verdict: 'wrong' },
  { id: 'pune-e-sakte', grade: 8, q: 'Zgjidh ekuacionin 4x + 6 = 2x + 14.', work: '4x − 2x = 14 − 6\n2x = 8\nx = 4', right: /4/, verdict: 'right' },
]
/** The same page as a good photo, a crooked one and a bad one. */
export const looks = { mire: 'none', shtremb: 'rotate(5deg)', keq: 'rotate(-3deg)' } as const
export const pages: { id: string; lines: string[]; must: string[] }[] = [
  { id: 'faqe-ekuacione', lines: ['Ushtrimi 4. Zgjidhni ekuacionin:', '7x + 15 = 2x + 40'], must: ['7x', '15', '2x', '40'] },
  { id: 'faqe-thyesa', lines: ['Ushtrimi 12. Njehsoni:', '5/8 − 1/6 + 3/4'], must: ['5', '8', '1', '6', '3', '4'] },
  { id: 'faqe-problem', lines: ['Problema 3. Një fshatar mblodhi 360 kg mollë.', 'Shiti 35% të tyre në treg dhe 1/4 e mbetjes', 'ia dha fqinjit. Sa kilogramë i mbetën?'], must: ['360', '35', '1/4', 'fqinj'] },
]
