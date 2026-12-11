// Budget dinners. Amounts are for 4 portions: a number is grams (or ml), "6stk" is pieces,
// "pk" is one whole package. Salt, pepper, oil, spices and stock cubes are assumed at home.

// Ingredients: words an offer's heading must contain (`match`, default [q]) and must not contain (`avoid`).
// `normal` is a rough everyday price in a low-price chain (kr per kg/litre, per piece or per package),
// used when the ingredient is not on offer.
export const INGREDIENTS = {
  kjottdeig: { label: 'Kjøttdeig', q: 'kjøttdeig', avoid: ['krydder', 'mix', 'saus'], normal: { kg: 120 } },
  kyllingfilet: { label: 'Kyllingfilet', q: 'kyllingfilet', avoid: ['pålegg', 'skivet', 'strimler i saus', 'panert'], normal: { kg: 150 } },
  kyllinglar: { label: 'Kyllinglår', q: 'kyllinglår', avoid: ['pålegg', 'grillet'], normal: { kg: 70 } },
  laks: { label: 'Laksefilet', q: 'laksefilet', avoid: ['røkt', 'gravet', 'pålegg'], normal: { kg: 200 } },
  torsk: { label: 'Torskefilet', q: 'torskefilet', avoid: ['panert', 'røkt', 'tørket'], normal: { kg: 180 } },
  fiskekaker: { label: 'Fiskekaker', q: 'fiskekaker', avoid: ['saus'], normal: { kg: 90 } },
  fiskepinner: { label: 'Fiskepinner', q: 'fiskepinner', normal: { kg: 110 } },
  polser: { label: 'Wienerpølser', q: 'wienerpølser', match: ['pølse'], normal: { kg: 110 } },
  bacon: { label: 'Bacon', q: 'bacon', avoid: ['chips', 'krydder', 'dressing', 'ost'], normal: { kg: 150 } },
  skinke: { label: 'Skinke i terninger', q: 'skinke terninger', match: ['skinke'], avoid: ['pålegg'], normal: { kg: 160 } },
  kjottkaker: { label: 'Kjøttkaker', q: 'kjøttkaker', avoid: ['saus', 'middag'], normal: { kg: 110 } },
  kotelett: { label: 'Svinekoteletter', q: 'koteletter', match: ['kotelett'], normal: { kg: 110 } },
  pytt: { label: 'Pytt i panne', q: 'pytt i panne', match: ['pytt'], normal: { kg: 50 } },
  egg: { label: 'Egg', q: 'egg', match: ['egg'], avoid: ['nudler', 'eggerøre', 'pasta', 'sjokolade', 'påske', 'kokt', 'salat'], normal: { stk: 4 } },
  melk: { liquid: true, label: 'Melk', q: 'lettmelk', match: ['melk'], avoid: ['sjokolade', 'kokos', 'havre', 'soya', 'mandel'], normal: { kg: 22 } },
  flote: { liquid: true, label: 'Matfløte', q: 'matfløte', match: ['fløte'], avoid: ['saus', 'is'], normal: { kg: 60 } },
  ost: { label: 'Revet ost', q: 'revet ost', match: ['revet'], normal: { kg: 130 } },
  smor: { label: 'Smør', q: 'smør', match: ['smør'], avoid: ['peanøtt', 'kakao', 'urte', 'hvitløk', 'brød'], normal: { kg: 120 } },
  spaghetti: { label: 'Spaghetti', q: 'spaghetti', avoid: ['saus', 'ferdig'], normal: { kg: 30 } },
  makaroni: { label: 'Makaroni', q: 'makaroni', avoid: ['ferdig', 'ost'], normal: { kg: 30 } },
  penne: { label: 'Penne', q: 'penne', avoid: ['ferdig', 'saus'], normal: { kg: 30 } },
  lasagne: { label: 'Lasagneplater', q: 'lasagneplater', match: ['lasagne'], avoid: ['ferdig', 'frossen'], normal: { kg: 60 } },
  nudler: { label: 'Nudler', q: 'nudler', avoid: ['kopp', 'suppe', 'cup'], normal: { kg: 50 } },
  ris: { label: 'Ris', q: 'jasminris', match: ['ris'], avoid: ['grøt', 'kaker', 'melk', 'nudler', 'pudding', 'pris', 'gris', 'ripsris', 'kris'], normal: { kg: 35 } },
  grotris: { label: 'Grøtris', q: 'grøtris', normal: { kg: 40 } },
  mel: { label: 'Hvetemel', q: 'hvetemel', avoid: ['sammalt'], normal: { kg: 20 } },
  tortilla: { label: 'Tortillalefser', q: 'tortilla', avoid: ['chips', 'krydder', 'saus'], normal: { pk: 25 } },
  hamburgerbrod: { label: 'Hamburgerbrød', q: 'hamburgerbrød', normal: { pk: 25 } },
  poteter: { label: 'Poteter', q: 'poteter', match: ['potet'], avoid: ['chips', 'mos', 'salat', 'gratinert', 'båter', 'pommes', 'rösti', 'krokett', 'søtpotet', 'skrelt'], normal: { kg: 20 } },
  lok: { label: 'Løk', q: 'gul løk', match: ['løk'], avoid: ['vår', 'hvitløk', 'stekt', 'pulver', 'krydder', 'suppe', 'dressing', 'ringer', 'sylte', 'purre'], normal: { kg: 20 } },
  gulrot: { label: 'Gulrøtter', q: 'gulrot', avoid: ['kake', 'juice', 'salat', 'stuing'], normal: { kg: 20 } },
  brokkoli: { label: 'Brokkoli', q: 'brokkoli', avoid: ['suppe', 'mix', 'blanding'], normal: { kg: 60 } },
  paprika: { label: 'Paprika', q: 'paprika', avoid: ['pulver', 'krydder', 'chips', 'saus', 'marinert', 'røkt'], normal: { kg: 60 } },
  isberg: { label: 'Isbergsalat', q: 'isbergsalat', normal: { pk: 25 } },
  tomat: { label: 'Tomater', q: 'tomater', match: ['tomat'], avoid: ['hakkede', 'knuste', 'puré', 'saus', 'ketchup', 'soltørkede', 'suppe', 'juice', 'hermetisk', 'cherry'], normal: { kg: 50 } },
  erter: { label: 'Grønne erter (frosne)', q: 'erter', avoid: ['sukker', 'kikerter', 'stuing', 'snack'], normal: { kg: 40 } },
  wok: { label: 'Wokgrønnsaker', q: 'wokgrønnsaker', match: ['wok'], avoid: ['saus', 'nudler'], normal: { kg: 50 } },
  hakkedetomater: { label: 'Hakkede tomater', q: 'hakkede tomater', match: ['hakkede', 'tomat'], normal: { kg: 25 } },
  kidney: { label: 'Kidneybønner', q: 'kidneybønner', normal: { kg: 30 } },
  linser: { label: 'Røde linser', q: 'røde linser', match: ['linser'], normal: { kg: 50 } },
  kokosmelk: { liquid: true, label: 'Kokosmelk', q: 'kokosmelk', avoid: ['drikk', 'light'], normal: { kg: 50 } },
  mais: { label: 'Mais', q: 'mais', avoid: ['chips', 'popcorn', 'mel', 'stivelse', 'kolbe', 'nøtter'], normal: { kg: 40 } },
  salsa: { label: 'Tacosaus', q: 'tacosaus', match: ['saus'], normal: { pk: 25 } },
  pizzasaus: { label: 'Pizzasaus', q: 'pizzasaus', normal: { pk: 20 } },
  syltetoy: { label: 'Syltetøy', q: 'syltetøy', avoid: ['sukkerfri'], normal: { kg: 60 } },
};

export const RECIPES = [
  { id: 'bolognese', emoji: '🍝', name: 'Spaghetti bolognese', kind: 'kjøtt', min: 30,
    items: [['kjottdeig', 400], ['spaghetti', 400], ['hakkedetomater', 400], ['lok', 100], ['gulrot', 150]],
    steps: 'Brun kjøttdeig og løk. Tilsett revet gulrot og tomater, la småkoke 15 min. Kok spaghetti og server.' },
  { id: 'taco', emoji: '🌮', name: 'Taco', kind: 'kjøtt', min: 25,
    items: [['kjottdeig', 400], ['tortilla', 'pk'], ['salsa', 'pk'], ['ost', 150], ['isberg', 'pk'], ['tomat', 250], ['mais', 150]],
    steps: 'Brun kjøttdeigen med tacokrydder og litt vann. Kutt grønnsakene og server i lefser.' },
  { id: 'chili', emoji: '🌶️', name: 'Chili con carne med ris', kind: 'kjøtt', min: 40,
    items: [['kjottdeig', 400], ['kidney', 400], ['hakkedetomater', 800], ['lok', 100], ['paprika', 150], ['ris', 300]],
    steps: 'Brun kjøttdeig og løk med chili og spisskummen. Tilsett tomater, paprika og bønner, kok 20 min. Server med ris.' },
  { id: 'lasagne', emoji: '🧀', name: 'Lasagne', kind: 'kjøtt', min: 60,
    items: [['kjottdeig', 400], ['lasagne', 250], ['hakkedetomater', 400], ['ost', 200], ['melk', 500], ['mel', 40], ['smor', 40], ['lok', 100]],
    steps: 'Lag kjøttsaus og hvit saus (smør, mel, melk). Legg lag med plater, kjøttsaus og hvit saus. Ost på toppen, 200 °C i 40 min.' },
  { id: 'burger', emoji: '🍔', name: 'Hjemmelagde hamburgere', kind: 'kjøtt', min: 25,
    items: [['kjottdeig', 500], ['hamburgerbrod', 'pk'], ['tomat', 200], ['isberg', 'pk'], ['lok', 100]],
    steps: 'Form fire burgere av kjøttdeigen, salt og pepper. Stek 4 min per side. Server i brød med salat, tomat og løk.' },
  { id: 'kjottkaker', emoji: '🥩', name: 'Kjøttkaker med poteter og erter', kind: 'kjøtt', min: 35,
    items: [['kjottkaker', 800], ['poteter', 1000], ['erter', 300]],
    steps: 'Kok poteter. Varm kjøttkakene i brun saus (pulver eller egen). Kok ertene i 3 min.' },
  { id: 'polser', emoji: '🌭', name: 'Pølser med potetmos', kind: 'kjøtt', min: 30,
    items: [['polser', 600], ['poteter', 1000], ['melk', 200], ['smor', 30], ['gulrot', 300]],
    steps: 'Kok og mos potetene med melk og smør. Varm pølsene. Server med råkost av gulrot.' },
  { id: 'makaronipolse', emoji: '🧆', name: 'Makaroni med pølser og ost', kind: 'kjøtt', min: 20,
    items: [['makaroni', 400], ['polser', 400], ['ost', 150], ['erter', 200]],
    steps: 'Kok makaroni. Skjær pølser i biter og stek. Bland alt med ost og erter.' },
  { id: 'carbonara', emoji: '🥓', name: 'Pasta carbonara', kind: 'kjøtt', min: 20,
    items: [['spaghetti', 400], ['bacon', 250], ['egg', '3stk'], ['flote', 200], ['ost', 100]],
    steps: 'Stek bacon sprøtt. Kok pasta. Visp egg, fløte og ost, og vend inn i den varme pastaen med baconet.' },
  { id: 'kotelett', emoji: '🍖', name: 'Svinekoteletter med poteter og brokkoli', kind: 'kjøtt', min: 30,
    items: [['kotelett', 800], ['poteter', 1000], ['brokkoli', 400]],
    steps: 'Stek kotelettene 3–4 min per side. Kok poteter og brokkoli.' },
  { id: 'pytt', emoji: '🍳', name: 'Pytt i panne med speilegg', kind: 'kjøtt', min: 15,
    items: [['pytt', 1000], ['egg', '4stk']],
    steps: 'Stek pytt i panne til den er gyllen. Stek speilegg og legg på toppen.' },
  { id: 'kyllinggryte', emoji: '🍛', name: 'Kyllinggryte med kokos og ris', kind: 'kylling', min: 35,
    items: [['kyllingfilet', 600], ['kokosmelk', 400], ['paprika', 200], ['lok', 100], ['ris', 300]],
    steps: 'Brun kylling og løk med karri. Tilsett paprika og kokosmelk, kok 15 min. Server med ris.' },
  { id: 'kyllingwok', emoji: '🥡', name: 'Kyllingwok med nudler', kind: 'kylling', min: 20,
    items: [['kyllingfilet', 500], ['wok', 600], ['nudler', 250]],
    steps: 'Stek kyllingstrimler på høy varme. Tilsett wokgrønnsaker og soyasaus. Vend inn kokte nudler.' },
  { id: 'kyllinglar', emoji: '🍗', name: 'Ovnsbakte kyllinglår med poteter', kind: 'kylling', min: 50,
    items: [['kyllinglar', 1200], ['poteter', 1000], ['gulrot', 400]],
    steps: 'Legg kyllinglår, potetbåter og gulrot i en form med olje og krydder. 200 °C i 45 min.' },
  { id: 'kyllingtaco', emoji: '🌯', name: 'Kyllingtaco', kind: 'kylling', min: 25,
    items: [['kyllingfilet', 500], ['tortilla', 'pk'], ['salsa', 'pk'], ['ost', 150], ['isberg', 'pk'], ['mais', 150]],
    steps: 'Stek kyllingstrimler med tacokrydder. Server i lefser med salat, mais, ost og saus.' },
  { id: 'laks', emoji: '🐟', name: 'Laks med poteter og brokkoli', kind: 'fisk', min: 30,
    items: [['laks', 500], ['poteter', 1000], ['brokkoli', 400], ['smor', 30]],
    steps: 'Stek laksen 3–4 min per side, eller 200 °C i ovn i 15 min. Kok poteter og brokkoli.' },
  { id: 'laksepasta', emoji: '🍜', name: 'Pasta med laks i fløtesaus', kind: 'fisk', min: 25,
    items: [['laks', 400], ['penne', 400], ['flote', 300], ['brokkoli', 300]],
    steps: 'Kok pasta. Stek laks i terninger, tilsett fløte og brokkoli og la det småkoke. Vend inn pastaen.' },
  { id: 'torsk', emoji: '🐠', name: 'Torsk med smørdampede grønnsaker', kind: 'fisk', min: 30,
    items: [['torsk', 600], ['poteter', 1000], ['gulrot', 300], ['smor', 50]],
    steps: 'Stek eller damp torsken. Kok poteter. Damp gulrot i litt smør og vann.' },
  { id: 'fiskekaker', emoji: '🐡', name: 'Fiskekaker med poteter og råkost', kind: 'fisk', min: 25,
    items: [['fiskekaker', 600], ['poteter', 1000], ['gulrot', 400]],
    steps: 'Stek fiskekakene. Kok poteter. Riv gulrot til råkost.' },
  { id: 'fiskepinner', emoji: '🍤', name: 'Fiskepinner med poteter og erter', kind: 'fisk', min: 25,
    items: [['fiskepinner', 500], ['poteter', 1000], ['erter', 300]],
    steps: 'Stek fiskepinnene i ovn eller panne. Kok poteter og erter.' },
  { id: 'omelett', emoji: '🥚', name: 'Ovnsomelett med skinke og paprika', kind: 'egg', min: 30,
    items: [['egg', '8stk'], ['melk', 200], ['skinke', 150], ['paprika', 200], ['ost', 100]],
    steps: 'Visp egg og melk. Hell over skinke og paprika i en form, ost på toppen. 180 °C i 25 min.' },
  { id: 'pannekaker', emoji: '🥞', name: 'Pannekaker med syltetøy', kind: 'vegetar', min: 40,
    items: [['mel', 300], ['melk', 700], ['egg', '4stk'], ['smor', 30], ['syltetoy', 200]],
    steps: 'Visp mel, melk, egg og en klype salt. La røren svelle 15 min og stek tynne pannekaker.' },
  { id: 'linsesuppe', emoji: '🥣', name: 'Linsesuppe', kind: 'vegetar', min: 35,
    items: [['linser', 300], ['hakkedetomater', 400], ['lok', 150], ['gulrot', 300]],
    steps: 'Fres løk og gulrot. Tilsett linser, tomater, 1 l vann og buljong. Kok 20 min og kjør med stavmikser.' },
  { id: 'pizza', emoji: '🍕', name: 'Hjemmelaget pizza', kind: 'kjøtt', min: 60,
    items: [['mel', 500], ['pizzasaus', 'pk'], ['ost', 300], ['skinke', 150], ['paprika', 150]],
    steps: 'Lag deig av mel, 3 dl lunkent vann, gjær og olje. Hev 30 min. Kjevle ut, ha på saus og fyll. 250 °C i 12 min.' },
  { id: 'risgrot', emoji: '🍚', name: 'Risgrøt', kind: 'vegetar', min: 60,
    items: [['grotris', 250], ['melk', 1500], ['smor', 30]],
    steps: 'Kok risen i 3 dl vann. Tilsett melken og la grøten småkoke under lokk i ca. 50 min. Rør innimellom.' },
];

export function parseAmount(a) {
  if (a === 'pk') return { pk: 1 };
  if (typeof a === 'string' && a.endsWith('stk')) return { stk: Number(a.replace('stk', '')) };
  return { g: Number(a) };
}

export function amountLabel(a, scale = 1, liquid = false) {
  const x = parseAmount(a);
  if (x.pk) return '1 pk';
  if (x.stk) return Math.ceil(x.stk * scale) + ' stk';
  return weightLabel(x.g * scale, liquid);
}

// 900 -> "900 g" or, for liquids, "9 dl"; 1500 -> "1,5 kg" / "1,5 l"
export function weightLabel(g, liquid = false) {
  const n = (v) => (Math.round(v * 10) / 10).toLocaleString('nb-NO');
  if (liquid) return g >= 1000 ? n(g / 1000) + ' l' : n(g / 100) + ' dl';
  return g >= 1000 ? n(g / 1000) + ' kg' : Math.round(g) + ' g';
}

