// The formula sheet. "calc" is worked out by the tests and must give "is"; "example" shows the same sum to the student.
export interface Formula { name: string; f: string; where: string; example?: string; calc?: string; is?: number }
export interface Sheet { subject: string; topic: string; list: Formula[] }
const x = (name: string, f: string, where: string, example?: string, calc?: string, is?: number): Formula => ({ name, f, where, example, calc, is })

export const sheets: Sheet[] = [
  { subject: 'matematike', topic: 'Syprina dhe perimetri', list: [
    x('Drejtkëndëshi', 'S = a × b;  P = 2 × (a + b)', 'a dhe b janë brinjët', 'a = 5, b = 3: S = 15', '5*3', 15),
    x('Katrori', 'S = a²;  P = 4 × a', 'a është brinja', 'a = 6: S = 36', '6^2', 36),
    x('Trekëndëshi', 'S = {a × h/2}', 'a është baza, h lartësia mbi të', 'a = 8, h = 5: S = 20', '8*5/2', 20),
    x('Paralelogrami', 'S = a × h', 'a është baza, h lartësia mbi të', 'a = 7, h = 4: S = 28', '7*4', 28),
    x('Trapezi', 'S = {(a + b) × h/2}', 'a dhe b janë bazat paralele, h lartësia', 'a = 6, b = 4, h = 3: S = 15', '(6+4)*3/2', 15),
    x('Rombi', 'S = {d₁ × d₂/2}', 'd₁ dhe d₂ janë diagonalet', 'd₁ = 10, d₂ = 6: S = 30', '10*6/2', 30),
    x('Rrethi', 'L = 2πr;  S = πr²', 'r është rrezja, L gjatësia e vijës rrethore, π ≈ 3,14', 'r = 10: S ≈ 314', '3.14*10^2', 314)] },
  { subject: 'matematike', topic: 'Vëllimi', list: [
    x('Kuboidi', 'V = a × b × c', 'a, b, c janë përmasat', 'a = 2, b = 3, c = 4: V = 24', '2*3*4', 24),
    x('Kubi', 'V = a³;  syprina = 6a²', 'a është brinja', 'a = 3: V = 27', '3^3', 27),
    x('Cilindri', 'V = πr²h', 'r është rrezja e bazës, h lartësia', 'r = 2, h = 5: V ≈ 62,8', '3.14*2^2*5', 62.8),
    x('Koni', 'V = {πr²h/3}', 'r është rrezja e bazës, h lartësia', 'r = 3, h = 10: V ≈ 94,2', '3.14*3^2*10/3', 94.2),
    x('Sfera', 'V = {4πr³/3};  S = 4πr²', 'r është rrezja', 'r = 3: V ≈ 113,04', '4*3.14*3^3/3', 113.04)] },
  { subject: 'matematike', topic: 'Algjebra', list: [
    x('Katrori i shumës', '(a + b)² = a² + 2ab + b²', 'Për ndryshesën: (a − b)² = a² − 2ab + b²', '(3 + 2)² = 9 + 12 + 4 = 25', '3^2+2*3*2+2^2', 25),
    x('Ndryshesa e katrorëve', 'a² − b² = (a − b)(a + b)', 'Vlen për çdo a dhe b', '7² − 5² = 2 × 12 = 24', '(7-5)*(7+5)', 24),
    x('Ekuacioni i fuqisë së dytë', 'x = {−b ± √D/2a},  D = b² − 4ac', 'Për ax² + bx + c = 0 me a ≠ 0. Kur D < 0 nuk ka rrënjë reale', 'x² − 5x + 6 = 0: D = 1, pra x = 3 ose x = 2', '(5+sqrt(1))/2', 3),
    x('Formulat e Vietës', 'x₁ + x₂ = −{b/a};  x₁ × x₂ = {c/a}', 'x₁ dhe x₂ janë rrënjët e ax² + bx + c = 0', 'x² − 5x + 6 = 0: 3 + 2 = 5', '3+2', 5),
    x('Fuqitë me bazë të njëjtë', 'aᵐ × aⁿ = aᵐ⁺ⁿ;  (aᵐ)ⁿ = aᵐⁿ', 'Kur pjesëtojmë, eksponentët zbriten', '2³ × 2² = 2⁵ = 32', '2^3*2^2', 32),
    x('Fuqia zero dhe negative', 'a⁰ = 1;  a⁻ⁿ = {1/aⁿ}', 'a ≠ 0', '2⁻³ = {1/8} = 0,125', '2^-3', 0.125),
    x('Përqindja', 'p% e N = {p × N/100}', 'N është e gjithë sasia', '15% e 200 = 30', '15*200/100', 30),
    x('Progresioni aritmetik', 'aₙ = a₁ + (n − 1)d;  Sₙ = {n(a₁ + aₙ)/2}', 'd është diferenca, n numri i kufizave', '1 + 2 + … + 10 = 55', '10*(1+10)/2', 55),
    x('Progresioni gjeometrik', 'aₙ = a₁ × qⁿ⁻¹;  Sₙ = {a₁(qⁿ − 1)/q − 1}', 'q është herësi, q ≠ 1', '1 + 2 + 4 + 8 = 15', '(2^4-1)/(2-1)', 15),
    x('Logaritmi', 'logₐ(xy) = logₐx + logₐy;  logₐ(xⁿ) = n logₐx', 'a > 0, a ≠ 1, x dhe y pozitivë', 'log₂8 = 3, sepse 2³ = 8', '2^3', 8)] },
  { subject: 'matematike', topic: 'Gjeometria dhe trigonometria', list: [
    x('Teorema e Pitagorës', 'c² = a² + b²', 'c është hipotenuza, a dhe b katetet', 'a = 3, b = 4: c = 5', 'sqrt(3^2+4^2)', 5),
    x('Sinusi, kosinusi, tangjenti', 'sin α = {kateti përballë/hipotenuza};  cos α = {kateti anëshkruar/hipotenuza}', 'tan α = {sin α/cos α}', 'Trekëndëshi 3, 4, 5: sin α = 0,6', '3/5', 0.6),
    x('Lidhja themelore', 'sin²α + cos²α = 1', 'Vlen për çdo kënd', '0,6² + 0,8² = 1', '0.6^2+0.8^2', 1),
    x('Teorema e sinusit', '{a/sin A} = {b/sin B} = {c/sin C}', 'Brinja dhe këndi përballë saj'),
    x('Teorema e kosinusit', 'c² = a² + b² − 2ab cos C', 'C është këndi midis a dhe b', 'a = 5, b = 8, C = 60°: c = 7', 'sqrt(5^2+8^2-2*5*8*0.5)', 7),
    x('Largesa midis dy pikave', 'd = √((x₂ − x₁)² + (y₂ − y₁)²)', 'Pikat (x₁, y₁) dhe (x₂, y₂)', '(1, 1) dhe (4, 5): d = 5', 'sqrt((4-1)^2+(5-1)^2)', 5),
    x('Drejtëza', 'y = kx + b;  k = {y₂ − y₁/x₂ − x₁}', 'k është koeficienti këndor, b prerja me boshtin y', '(1, 2) dhe (3, 8): k = 3', '(8-2)/(3-1)', 3),
    x('Shuma e këndeve të shumëkëndëshit', '(n − 2) × 180°', 'n është numri i brinjëve', 'Gjashtëkëndëshi: 720°', '(6-2)*180', 720)] },
  { subject: 'matematike', topic: 'Analiza', list: [
    x('Derivati i fuqisë', '(xⁿ)′ = n × xⁿ⁻¹', 'Derivati i një numri është 0', '(x³)′ në x = 2: 3 × 4 = 12', '3*2^2', 12),
    x('Prodhimi dhe herësi', '(uv)′ = u′v + uv′;  ({u/v})′ = {u′v − uv′/v²}', 'u dhe v janë funksione, v ≠ 0'),
    x('Derivate për t’i ditur', '(sin x)′ = cos x;  (cos x)′ = −sin x;  (eˣ)′ = eˣ;  (ln x)′ = {1/x}', 'x në radianë; te ln x, x > 0'),
    x('Integrali i fuqisë', '∫xⁿdx = {xⁿ⁺¹/n + 1} + C', 'n ≠ −1', '∫x²dx nga 0 te 3 = 9', '3^3/3', 9)] },
  { subject: 'matematike', topic: 'Statistika dhe probabiliteti', list: [
    x('Mesatarja', 'x̄ = {shuma e vlerave/numri i tyre}', 'Mesorja është vlera në mes, kur i rendit', '7, 8, 9: mesatarja 8', '(7+8+9)/3', 8),
    x('Probabiliteti', 'P(A) = {rastet e favorshme/të gjitha rastet}', 'Rastet duhet të kenë mundësi të barabartë. P është nga 0 te 1', 'Numër çift me një zar: 0,5', '3/6', 0.5),
    x('Ngjarja e kundërt', 'P(jo A) = 1 − P(A)', 'Njëra nga të dyja ndodh patjetër', 'P(A) = 0,3: e kundërta 0,7', '1-0.3', 0.7),
    x('Kombinacionet', 'C(n, k) = {n!/k!(n − k)!}', 'Zgjedhim k nga n, radha nuk ka rëndësi', '2 nga 5: 10 mënyra', '5*4/2', 10)] },
  { subject: 'fizike', topic: 'Lëvizja dhe forca', list: [
    x('Shpejtësia', 'v = {s/t}', 's rruga (m), t koha (s), v në m/s. 1 m/s = 3,6 km/h', '100 m në 20 s: 5 m/s', '100/20', 5),
    x('Nxitimi', 'a = {v − v₀/t}', 'v₀ është shpejtësia në fillim, a në m/s²', 'Nga 0 në 20 m/s për 5 s: 4 m/s²', '(20-0)/5', 4),
    x('Rruga me nxitim të njëtrajtshëm', 's = v₀t + {at²/2};  v² = v₀² + 2as', 'Vlen kur a nuk ndryshon', 'v₀ = 0, a = 2, t = 3: s = 9 m', '2*3^2/2', 9),
    x('Ligji i dytë i Njutonit', 'F = m × a', 'F në njutonë (N), m në kg', '10 kg me 3 m/s²: 30 N', '10*3', 30),
    x('Pesha', 'P = m × g', 'g ≈ 9,8 m/s² (shpesh merret 10)', '5 kg: 49 N', '5*9.8', 49),
    x('Forca e fërkimit', 'F = μ × N', 'μ është koeficienti, N forca normale', 'μ = 0,2, N = 50: 10 N', '0.2*50', 10),
    x('Impulsi', 'p = m × v', 'Në një sistem të mbyllur impulsi i përgjithshëm ruhet', '2 kg me 5 m/s: 10 kg·m/s', '2*5', 10)] },
  { subject: 'fizike', topic: 'Puna, energjia, trysnia', list: [
    x('Puna', 'A = F × s × cos α', 'α është këndi midis forcës dhe zhvendosjes. Njësia: xhul (J)', '20 N, 5 m, α = 0°: 100 J', '20*5', 100),
    x('Fuqia', 'P = {A/t}', 'Njësia: vat (W)', '600 J në 60 s: 10 W', '600/60', 10),
    x('Energjia kinetike', 'E = {mv²/2}', 'm në kg, v në m/s', '2 kg me 3 m/s: 9 J', '2*3^2/2', 9),
    x('Energjia potenciale', 'E = mgh', 'h është lartësia në metra', '2 kg në 5 m: 98 J', '2*9.8*5', 98),
    x('Dendësia', 'ρ = {m/V}', 'Njësia: kg/m³. Uji: 1000 kg/m³', '500 kg në 0,5 m³: 1000', '500/0.5', 1000),
    x('Trysnia', 'p = {F/S};  në lëng: p = ρgh', 'Njësia: paskal (Pa)', '100 N mbi 0,5 m²: 200 Pa', '100/0.5', 200),
    x('Nxehtësia', 'Q = m × c × ΔT', 'c është nxehtësia specifike. Uji: 4200 J/(kg·°C)', '1 kg ujë, 10 °C: 42 000 J', '1*4200*10', 42000)] },
  { subject: 'fizike', topic: 'Rryma, valët, drita', list: [
    x('Ligji i Omit', 'I = {U/R}', 'U tensioni (V), R rezistenca (Ω), I rryma (A)', '12 V, 4 Ω: 3 A', '12/4', 3),
    x('Rezistorë në seri', 'R = R₁ + R₂', 'Rryma është e njëjtë te secili', '3 Ω dhe 6 Ω: 9 Ω', '3+6', 9),
    x('Rezistorë në paralel', '{1/R} = {1/R₁} + {1/R₂}', 'Tensioni është i njëjtë te secili', '3 Ω dhe 6 Ω: 2 Ω', '1/(1/3+1/6)', 2),
    x('Fuqia elektrike', 'P = U × I', 'Njësia: vat (W)', '220 V, 2 A: 440 W', '220*2', 440),
    x('Ligji i Kulonit', 'F = {k × q₁ × q₂/r²}', 'k ≈ 9 × 10⁹ N·m²/C², r është largësia', 'Dyfisho r: forca bie 4 herë', '2^2', 4),
    x('Shpejtësia e valës', 'v = λ × f', 'λ gjatësia e valës (m), f frekuenca (Hz)', 'λ = 2 m, f = 170 Hz: 340 m/s', '2*170', 340),
    x('Ligji i thyerjes', 'n₁ sin α = n₂ sin β', 'n është treguesi i thyerjes; këndet maten nga pingulja'),
    x('Thjerrëza e hollë', '{1/f} = {1/d} + {1/d′}', 'f vatra, d largësia e objektit, d′ e shëmbëllimit', 'd = 30, d′ = 15: f = 10 cm', '1/(1/30+1/15)', 10)] },
  { subject: 'kimi', topic: 'Llogaritjet', list: [
    x('Sasia e lëndës', 'n = {m/M}', 'm masa (g), M masa molare (g/mol), n në mol', '36 g ujë, M = 18: 2 mol', '36/18', 2),
    x('Numri i grimcave', 'N = n × Nₐ', 'Nₐ ≈ 6,02 × 10²³ për mol', '2 mol: 12,04 × 10²³', '2*6.02', 12.04),
    x('Vëllimi i gazit', 'V = n × 22,4 L', 'Në kushte normale (0 °C, 1 atm)', '2 mol: 44,8 L', '2*22.4', 44.8),
    x('Përqendrimi molar', 'c = {n/V}', 'V është vëllimi i tretësirës në litra', '0,5 mol në 2 L: 0,25 mol/L', '0.5/2', 0.25),
    x('Përqindja në masë', 'w = {m lënda/m tretësira} × 100%', 'Tretësira = lënda + tretësi', '20 g kripë në 200 g tretësirë: 10%', '20/200*100', 10),
    x('pH', 'pH = −log[H⁺]', 'Nën 7 acid, 7 asnjanës, mbi 7 bazik (në 25 °C)', '[H⁺] = 10⁻³: pH = 3'),
    x('Gazi ideal', 'pV = nRT', 'T në kelvin (°C + 273), R ≈ 8,31 J/(mol·K)', '27 °C = 300 K', '27+273', 300)] },
  { subject: 'ekonomi', topic: 'Paraja dhe firma', list: [
    x('Interesi i thjeshtë', 'I = P × r × t', 'P shuma, r norma vjetore, t vitet', '10 000 lekë, 5%, 2 vjet: 1 000 lekë', '10000*0.05*2', 1000),
    x('Interesi i përbërë', 'S = P × (1 + r)ᵗ', 'Interesi i shtohet shumës çdo vit', '10 000 lekë, 10%, 2 vjet: 12 100', '10000*1.1^2', 12100),
    x('Fitimi', 'fitimi = të ardhurat − kostot', 'Të ardhurat = çmimi × sasia', '50 copë me 200 lekë, kosto 7 000: 3 000', '50*200-7000', 3000),
    x('Pika e barazimit', 'Q = {kosto fikse/çmimi − kosto variabël për njësi}', 'Sa copë duhen për të mos humbur', '6 000 : (50 − 30) = 300 copë', '6000/(50-30)', 300),
    x('Elasticiteti i kërkesës', 'E = {ndryshimi i sasisë në %/ndryshimi i çmimit në %}', 'Pa shenjën: mbi 1 elastike, nën 1 joelastike', 'Çmimi +10%, sasia −20%: 2', '20/10', 2)] },
]
