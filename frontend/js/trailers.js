/**
 * DEVCINE — Resolvedor Unificado e Player de Trailers Oficiais (YouTube)
 * Evita trailers errados (sem match por substring cego / sem fan-made),
 * corrige erro de incorporação (referrerpolicy + youtube.com/embed) e
 * evita fallback quebrado (embed?listType=search).
 */

const YOUTUBE_API_KEY = 'AIzaSyCYA1SFX8EF35mTU3Hsh_KCgIxgVs2Fkzc';
const TRAILER_STORAGE_KEY = 'devcine_trailer_cache_v2';
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MEMORY_CACHE = new Map();

const OFFICIAL_CHANNEL_PATTERNS = [
  'warner bros', 'universal pictures', 'walt disney', 'disney', 'pixar',
  'paramount', 'sony pictures', 'ingresso.com', 'netflix', 'prime video',
  '20th century', 'paris filmes', 'diamond films', 'max brasil', 'hbo',
  'apple tv', 'marvel', 'star wars', 'star+ brasil', 'playarte', 'imagem filmes',
  'o2 filmes', 'lionsgate', 'miramax', 'a24', 'searchlight', 'focus features',
  'mgm', 'studiocanal', 'gkids', 'rotten tomatoes', 'movieclips', 'adoro cinema'
];

const REJECTED_TITLE_TERMS = [
  'fan made', 'fan-made', 'fan trailer', 'concept trailer', 'concept',
  'fan edit', 'ai trailer', 'trailer conceitual', 'parody', 'paródia', 'parodia',
  'reaction', 'reagindo', 'reacting', 'review', 'crítica', 'critica',
  'análise', 'analise', 'ending explained', 'final explicado', 'explicado',
  'soundtrack', 'trilha sonora', 'resumo', 'recap', 'filme completo',
  'full movie', 'completo dublado', 'gameplay', 'tributo', 'tribute',
  'making of', 'bloopers', 'erros de gravação', 'interview', 'entrevista',
  '#shorts', 'dublagem digital', 'canal bostileiro', 'batman 4', 'homem de ferro 4'
];

const PTBR_STOP_WORDS = new Set([
  'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'da', 'do', 'das', 'dos',
  'e', 'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'ao', 'aos',
  'the', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'and'
]);

/**
 * Mapa verificado (todos públicos, embeddable=true e conferidos com o filme/ano correto).
 * Cada entrada pode ser um único objeto { id, year } ou array de objetos para títulos homônimos.
 */
const CURATED_TRAILERS = {
  'interstellar': { id: 'UpGFBQOrZmQ', year: 2014 },
  'interestelar': { id: 'UpGFBQOrZmQ', year: 2014 },
  'inception': { id: 'R_VX0e0PX90', year: 2010 },
  'a origem': { id: 'R_VX0e0PX90', year: 2010 },
  'the dark knight': { id: 'oFJ7Yry2p18', year: 2008 },
  'batman: o cavaleiro das trevas': { id: 'oFJ7Yry2p18', year: 2008 },
  'oppenheimer': { id: 'F3OxA9Cz17A', year: 2023 },
  'dune: part two': { id: 'RK1xTZi9wb4', year: 2024 },
  'duna: parte 2': { id: 'RK1xTZi9wb4', year: 2024 },
  'dune': { id: 'dnBpZuSUISQ', year: 2021 },
  'duna': { id: 'dnBpZuSUISQ', year: 2021 },
  'gladiator': { id: 'P5ieIbInFpg', year: 2000 },
  'gladiador': { id: 'P5ieIbInFpg', year: 2000 },
  'fight club': { id: 'Fs0-4NLSO2Y', year: 1999 },
  'clube da luta': { id: 'Fs0-4NLSO2Y', year: 1999 },
  'se7en': { id: 'dGzGUQ2CDzQ', year: 1995 },
  'seven': { id: 'dGzGUQ2CDzQ', year: 1995 },
  'se7en: os sete crimes capitais': { id: 'dGzGUQ2CDzQ', year: 1995 },
  'seven: os sete crimes capitais': { id: 'dGzGUQ2CDzQ', year: 1995 },
  'seven - os sete crimes capitais': { id: 'dGzGUQ2CDzQ', year: 1995 },
  'os sete crimes capitais': { id: 'dGzGUQ2CDzQ', year: 1995 },
  "harry potter and the sorcerer's stone": { id: 'o9Y03GaOCuo', year: 2001 },
  'harry potter e a pedra filosofal': { id: 'o9Y03GaOCuo', year: 2001 },
  'star wars: episode iv - a new hope': { id: 'vZ734NWnAHA', year: 1977 },
  'star wars: uma nova esperanca': { id: 'vZ734NWnAHA', year: 1977 },
  'pulp fiction': { id: 'mLB0yWU2i90', year: 1994 },
  'pulp fiction: tempo de violencia': { id: 'mLB0yWU2i90', year: 1994 },
  'the matrix': { id: 'mPYfd6PCmYY', year: 1999 },
  'matrix': { id: 'mPYfd6PCmYY', year: 1999 },
  'avatar': { id: '5PSNL1qE6VY', year: 2009 },
  'avatar: the way of water': { id: 'x5pZI-DmtrE', year: 2022 },
  'avatar: o caminho da agua': { id: 'x5pZI-DmtrE', year: 2022 },
  'spider-man: no way home': { id: 'CyiiEJRZjSU', year: 2021 },
  'homem-aranha: sem volta para casa': { id: 'CyiiEJRZjSU', year: 2021 },
  'avengers: endgame': { id: 'PgrmbRID0eY', year: 2019 },
  'vingadores: ultimato': { id: 'PgrmbRID0eY', year: 2019 },
  'the godfather': { id: 'UaVTIH8mujA', year: 1972 },
  'o poderoso chefao': { id: 'UaVTIH8mujA', year: 1972 },
  'the shawshank redemption': { id: 'Y22NgkErOAk', year: 1994 },
  'um sonho de liberdade': { id: 'Y22NgkErOAk', year: 1994 },
  'forrest gump': { id: 'vDY_uZAaU7g', year: 1994 },
  'forrest gump: o contador de historias': { id: 'vDY_uZAaU7g', year: 1994 },
  'titanic': { id: 'CHekzSiZjrY', year: 1997 },
  'the lord of the rings: the fellowship of the ring': { id: '_nZdmwHrcnw', year: 2001 },
  'o senhor dos aneis: a sociedade do anel': { id: '_nZdmwHrcnw', year: 2001 },
  'parasite': { id: 'xFCrQy5IXI0', year: 2019 },
  'parasita': { id: 'xFCrQy5IXI0', year: 2019 },
  'whiplash': { id: 'iTgk3WbTErk', year: 2014 },
  'whiplash: em busca da perfeicao': { id: 'iTgk3WbTErk', year: 2014 },
  'joker': { id: 'zAGVQLHvwOY', year: 2019 },
  'coringa': { id: 'zAGVQLHvwOY', year: 2019 },
  'blade runner 2049': { id: 'dLIbiA19rEg', year: 2017 },
  'spirited away': { id: 'ByXuk9QqQkk', year: 2001 },
  'a viagem de chihiro': { id: 'ByXuk9QqQkk', year: 2001 },
  'django unchained': { id: 'tivv135aGbc', year: 2012 },
  'django livre': { id: 'tivv135aGbc', year: 2012 },
  'the batman': { id: 'IB4Tkgo8_Lc', year: 2022 },
  'batman': { id: 'IB4Tkgo8_Lc', year: 2022 },
  'inglourious basterds': { id: 'w1O5LThfp7w', year: 2009 },
  'bastardos inglorios': { id: 'w1O5LThfp7w', year: 2009 },
  'the prestige': { id: '7hn72YKKxt8', year: 2006 },
  'o grande truque': { id: '7hn72YKKxt8', year: 2006 },
  'shutter island': { id: 'gL4rP2prdfg', year: 2010 },
  'ilha do medo': { id: 'gL4rP2prdfg', year: 2010 },
  'goodfellas': { id: '2ilzidi_J8Q', year: 1990 },
  'os bons companheiros': { id: '2ilzidi_J8Q', year: 1990 },
  'back to the future': { id: 'qvsgGtivCgs', year: 1985 },
  'de volta para o futuro': { id: 'qvsgGtivCgs', year: 1985 },
  'jurassic park': { id: 'QWBKEmWWL38', year: 1993 },
  'the wolf of wall street': { id: 'sSbxgk5IEMU', year: 2013 },
  'o lobo de wall street': { id: 'sSbxgk5IEMU', year: 2013 },
  'the silence of the lambs': { id: '8Qsq6DrYDxE', year: 1991 },
  'o silencio dos inocentes': { id: '8Qsq6DrYDxE', year: 1991 },
  'leon: the professional': { id: 'aNQqoExfQsg', year: 1994 },
  'o profissional': { id: 'aNQqoExfQsg', year: 1994 },
  'top gun: maverick': { id: '7aOCYTflp8o', year: 2022 },
  'john wick': { id: '2AUmvWm5ZDQ', year: 2014 },
  'john wick: de volta ao jogo': { id: '2AUmvWm5ZDQ', year: 2014 },
  'john wick: chapter 4': { id: 'gZtmzT9Wgrw', year: 2023 },
  'john wick 4: baba yaga': { id: 'gZtmzT9Wgrw', year: 2023 },
  'spider-man: into the spider-verse': { id: 'SS6ABPkfmBE', year: 2018 },
  'homem-aranha no aranhaverso': { id: 'SS6ABPkfmBE', year: 2018 },
  'homem-aranha: no aranhaverso': { id: 'SS6ABPkfmBE', year: 2018 },
  'coco': { id: 'iLmZZV-Nkuk', year: 2017 },
  'viva - a vida e uma festa': { id: 'iLmZZV-Nkuk', year: 2017 },
  'viva: a vida e uma festa': { id: 'iLmZZV-Nkuk', year: 2017 },
  'wall-e': { id: 'm5_lIuBXKWk', year: 2008 },
  'alien': { id: 'jQ5lPt9edzQ', year: 1979 },
  'alien: o 8o passageiro': { id: 'jQ5lPt9edzQ', year: 1979 },
  'alien, o oitavo passageiro': { id: 'jQ5lPt9edzQ', year: 1979 },
  'the shining': { id: 'FZQvIJxG9Xs', year: 1980 },
  'o iluminado': { id: 'FZQvIJxG9Xs', year: 1980 },
  'get out': { id: 'mDGV5UucTu8', year: 2017 },
  'corra!': { id: 'mDGV5UucTu8', year: 2017 },
  'corra': { id: 'mDGV5UucTu8', year: 2017 },
  'hereditary': { id: 'Ui13PlmyZhQ', year: 2018 },
  'hereditario': { id: 'Ui13PlmyZhQ', year: 2018 },
  'breaking bad': { id: '_-Nv0JOcGxg', year: 2008 },
  'game of thrones': { id: 'KPLWWIOCOOQ', year: 2011 },
  'stranger things': { id: 'RMmGQNNl164', year: 2016 },
  'the last of us': { id: 'IcR-6y3Q9XI', year: 2023 },
  'severance': { id: 'ewAXa9LJxxw', year: 2022 },
  'ruptura': { id: 'ewAXa9LJxxw', year: 2022 },
  'chernobyl': { id: 's9APLXM9Ei8', year: 2019 },
  'everything everywhere all at once': { id: 'D6hD2bjEtSQ', year: 2022 },
  'tudo em todo o lugar ao mesmo tempo': { id: 'D6hD2bjEtSQ', year: 2022 },
  'la la land': { id: 'UD-Cb2yeAPA', year: 2016 },
  'la la land: cantando estacoes': { id: 'UD-Cb2yeAPA', year: 2016 },
  "schindler's list": { id: 'GAf0nGq_FXQ', year: 1993 },
  'a lista de schindler': { id: 'GAf0nGq_FXQ', year: 1993 },
  'saving private ryan': { id: 'WdHJ_nLRjIA', year: 1998 },
  'o resgate do soldado ryan': { id: 'WdHJ_nLRjIA', year: 1998 },
  'the departed': { id: 'iojhqm0JTW4', year: 2006 },
  'os infiltrados': { id: 'iojhqm0JTW4', year: 2006 },
  'memento': { id: 'sHRiMXd5fos', year: 2000 },
  'amnesia': { id: 'sHRiMXd5fos', year: 2000 },
  'the truman show': { id: 'dlnmQbPGuls', year: 1998 },
  'o show de truman': { id: 'dlnmQbPGuls', year: 1998 },
  'mad max: fury road': { id: 'cNQGfWtaKLI', year: 2015 },
  'mad max: estrada da furia': { id: 'cNQGfWtaKLI', year: 2015 },
  'the green mile': { id: 'Ki4haFrqSrw', year: 1999 },
  'a espera de um milagre': { id: 'Ki4haFrqSrw', year: 1999 },
  'city of god': { id: 'fZJUKixyeXM', year: 2002 },
  'cidade de deus': { id: 'fZJUKixyeXM', year: 2002 },
  'your name.': { id: 'xU47nhruN-Q', year: 2016 },
  'your name': { id: 'xU47nhruN-Q', year: 2016 },
  'kimi no na wa': { id: 'xU47nhruN-Q', year: 2016 },
  'princess mononoke': { id: '4OiMOHRDs14', year: 1997 },
  'princesa mononoke': { id: '4OiMOHRDs14', year: 1997 },
  'no country for old men': { id: '38A__WT3-o0', year: 2007 },
  'onde os fracos nao tem vez': { id: '38A__WT3-o0', year: 2007 },
  'catch me if you can': { id: 's-7pyIxz8Qg', year: 2002 },
  'prenda-me se for capaz': { id: 's-7pyIxz8Qg', year: 2002 },
  'deadpool & wolverine': { id: 'dEbe0rS4Z2A', year: 2024 },
  'guardians of the galaxy': { id: '8VN_l57QWyQ', year: 2014 },
  'guardioes da galaxia': { id: '8VN_l57QWyQ', year: 2014 },
  'iron man': { id: '8ugaeA-nMTc', year: 2008 },
  'homem de ferro': { id: '8ugaeA-nMTc', year: 2008 },
  'the grand budapest hotel': { id: 'sF7hAbQR7kk', year: 2014 },
  'o grande hotel budapeste': { id: 'sF7hAbQR7kk', year: 2014 },
  'amelie': { id: '2UT5xaAfxWU', year: 2001 },
  'o fabuloso destino de amelie poulain': { id: '2UT5xaAfxWU', year: 2001 },
  'kill bill: vol. 1': { id: '_J4Ufh8K390', year: 2003 },
  'kill bill: volume 1': { id: '_J4Ufh8K390', year: 2003 },
  'terminator 2: judgment day': { id: 'CRRlbK5w8AE', year: 1991 },
  'o exterminador do futuro 2': { id: 'CRRlbK5w8AE', year: 1991 },
  'exterminador do futuro 2': { id: 'CRRlbK5w8AE', year: 1991 },
  'transformers': { id: 'CbX_SIz_9fk', year: 2007 },
  'transformers: revenge of the fallen': { id: 'fnXzKwUgDhg', year: 2009 },
  'transformers: a vinganca dos derrotados': { id: 'fnXzKwUgDhg', year: 2009 },
  'transformers: dark of the moon': { id: '3H8bnKdf654', year: 2011 },
  'transformers: o lado oculto da lua': { id: '3H8bnKdf654', year: 2011 },
  'transformers: age of extinction': { id: 'dYDGqmxMZFI', year: 2014 },
  'transformers: a era da extincao': { id: 'dYDGqmxMZFI', year: 2014 },
  'transformers: the last knight': { id: 'AntcyqJ6brc', year: 2017 },
  'transformers: o ultimo cavaleiro': { id: 'AntcyqJ6brc', year: 2017 },
  'bumblebee': { id: 'lcwmDAYt22k', year: 2018 },
  'transformers: rise of the beasts': { id: 'itnqEauWQZM', year: 2023 },
  'transformers: o despertar das feras': { id: 'itnqEauWQZM', year: 2023 },
  'transformers one': { id: 'u2NuUWuwPCM', year: 2024 },
  'transformers: o inicio': { id: 'u2NuUWuwPCM', year: 2024 },
  // Extras completos do catálogo Recomendador ("O Que Assistir?")
  'arrival': { id: 'tFMo3UJ4B4g', year: 2016 },
  'a chegada': { id: 'tFMo3UJ4B4g', year: 2016 },
  'ex machina': { id: 'sNExF5WYMaA', year: 2014 },
  'ex machina: instinto artificial': { id: 'sNExF5WYMaA', year: 2014 },
  'donnie darko': { id: 'bzLn8sYeM9o', year: 2001 },
  'eternal sunshine of the spotless mind': { id: '07-QBnEkgXU', year: 2004 },
  'brilho eterno de uma mente sem lembrancas': { id: '07-QBnEkgXU', year: 2004 },
  'mission: impossible - fallout': { id: 'wb49-oV0F78', year: 2018 },
  'missao: impossivel - efeito fallout': { id: 'wb49-oV0F78', year: 2018 },
  'die hard': { id: 'jaJuwKCmJbY', year: 1988 },
  'duro de matar': { id: 'jaJuwKCmJbY', year: 1988 },
  'superbad': { id: '4eaZ_48ZYog', year: 2007 },
  'superbad: e hoje': { id: '4eaZ_48ZYog', year: 2007 },
  'the hangover': { id: 'tcdUhdOlz9M', year: 2009 },
  'se beber, nao case!': { id: 'tcdUhdOlz9M', year: 2009 },
  'shrek': { id: 'CwXOrWvPBPk', year: 2001 },
  'o auto da compadecida': { id: 'XPuMu_ENzlg', year: 2000 },
  'school of rock': { id: 'TExoc0MG4I4', year: 2003 },
  'escola de rock': { id: 'TExoc0MG4I4', year: 2003 },
  "ferris bueller's day off": { id: '0ZDbKhkLxTs', year: 1986 },
  'curtindo a vida adoidado': { id: '0ZDbKhkLxTs', year: 1986 },
  'knives out': { id: 'qGqiHJTsRkQ', year: 2019 },
  'entre facas e segredos': { id: 'qGqiHJTsRkQ', year: 2019 },
  'zombieland': { id: '8m9EVP8X7N8', year: 2009 },
  'zumbilandia': { id: '8m9EVP8X7N8', year: 2009 },
  'life is beautiful': { id: '8CTjcVr9Iao', year: 1997 },
  'a vida e bela': { id: '8CTjcVr9Iao', year: 1997 },
  "hachi: a dog's tale": { id: 'UFY8vW5IedY', year: 2009 },
  'sempre ao seu lado': { id: 'UFY8vW5IedY', year: 2009 },
  'the pursuit of happyness': { id: 'DMOBlEcRuw8', year: 2006 },
  'a procura da felicidade': { id: 'DMOBlEcRuw8', year: 2006 },
  'up': { id: 'HWEW_qTLSEE', year: 2009 },
  'up: altas aventuras': { id: 'HWEW_qTLSEE', year: 2009 },
  'central station': { id: 'MphAVaSmigg', year: 1998 },
  'central do brasil': { id: 'MphAVaSmigg', year: 1998 },
  'grave of the fireflies': { id: 'lhlh7JVcTt8', year: 1988 },
  'tumulo dos vagalumes': { id: 'lhlh7JVcTt8', year: 1988 },
  'cinema paradiso': { id: 'C2-GX0Tltgw', year: 1988 },
  'a quiet place': { id: 'WR7cc5t7tv8', year: 2018 },
  'um lugar silencioso': { id: 'WR7cc5t7tv8', year: 2018 },
  'prisoners': { id: 'bpXfcTF6iVk', year: 2013 },
  'os suspeitos': { id: 'bpXfcTF6iVk', year: 2013 },
  'gone girl': { id: '2-_-1nJf8Vg', year: 2014 },
  'garota exemplar': { id: '2-_-1nJf8Vg', year: 2014 },
  'the conjuring': { id: 'ejMMn0t58Lc', year: 2013 },
  'invocacao do mal': { id: 'ejMMn0t58Lc', year: 2013 },
  'black swan': { id: '5jaI1XOB-bs', year: 2010 },
  'cisne negro': { id: '5jaI1XOB-bs', year: 2010 },
  'how to train your dragon': { id: '2AKsAxrhqgM', year: 2010 },
  'como treinar o seu dragao': { id: '2AKsAxrhqgM', year: 2010 },
  "howl's moving castle": { id: 'iwROgK94zcM', year: 2004 },
  'o castelo animado': { id: 'iwROgK94zcM', year: 2004 },
  "pan's labyrinth": { id: 'jVZRnnVSQ8k', year: 2006 },
  'o labirinto do fauno': { id: 'jVZRnnVSQ8k', year: 2006 },
  'pirates of the caribbean: the curse of the black pearl': { id: 'naQr0uTrH_s', year: 2003 },
  'piratas do caribe: a maldicao do perola negra': { id: 'naQr0uTrH_s', year: 2003 }
};

function stripAccents(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeKey(str) {
  return stripAccents(str)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAlnumWords(str) {
  return stripAccents(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseStartYear(year) {
  const match = String(year || '').match(/\d{4}/);
  return match ? Number(match[0]) : null;
}

function isYearCompatible(expectedYear, entryYear) {
  if (!expectedYear || !entryYear) return true;
  return Math.abs(expectedYear - entryYear) <= 2;
}

// Pré-computa índice normalizado sem acentos para correspondência exata rápida
const NORMALIZED_TRAILER_INDEX = new Map();
for (const [rawKey, entry] of Object.entries(CURATED_TRAILERS)) {
  const list = Array.isArray(entry) ? entry : [entry];
  for (const keyVariant of [normalizeKey(rawKey), normalizeAlnumWords(rawKey)]) {
    if (!keyVariant) continue;
    const prev = NORMALIZED_TRAILER_INDEX.get(keyVariant) || [];
    NORMALIZED_TRAILER_INDEX.set(keyVariant, [...prev, ...list]);
  }
}

function extractTitleVariants(title) {
  const variants = [];
  const raw = String(title || '').trim();
  if (!raw) return variants;
  variants.push(raw);

  // Ex: "A Origem (Inception)" -> testa também "A Origem" e "Inception"
  const parenMatch = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const outer = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    if (outer) variants.push(outer);
    if (inner && !/^\d{4}$/.test(inner)) variants.push(inner);
  }
  return variants;
}

function lookupCuratedTrailer(title, expectedYear) {
  const variants = extractTitleVariants(title);
  for (const variant of variants) {
    for (const k of [normalizeKey(variant), normalizeAlnumWords(variant)]) {
      const candidates = NORMALIZED_TRAILER_INDEX.get(k);
      if (!candidates || candidates.length === 0) continue;
      const matched = candidates.find((c) => isYearCompatible(expectedYear, c.year));
      if (matched) return matched.id;
    }
  }
  return null;
}

function readPersistentCache(cacheKey) {
  if (MEMORY_CACHE.has(cacheKey)) return MEMORY_CACHE.get(cacheKey);
  try {
    const raw = localStorage.getItem(TRAILER_STORAGE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw);
    const entry = store?.[cacheKey];
    if (entry && entry.id && (Date.now() - Number(entry.ts || 0)) < CACHE_TTL_MS) {
      MEMORY_CACHE.set(cacheKey, entry.id);
      return entry.id;
    }
  } catch (_) {}
  return null;
}

function writePersistentCache(cacheKey, videoId) {
  if (!videoId) return;
  MEMORY_CACHE.set(cacheKey, videoId);
  try {
    const raw = localStorage.getItem(TRAILER_STORAGE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(store);
    if (keys.length > 160) {
      keys.slice(0, 40).forEach((k) => delete store[k]);
    }
    store[cacheKey] = { id: videoId, ts: Date.now() };
    localStorage.setItem(TRAILER_STORAGE_KEY, JSON.stringify(store));
  } catch (_) {}
}

function getCoreTokens(text) {
  return normalizeAlnumWords(text)
    .split(' ')
    .filter((tok) => tok.length >= 2 && !PTBR_STOP_WORDS.has(tok));
}

function extractSequelMarkers(text) {
  const norm = normalizeAlnumWords(text);
  const markers = new Set();
  for (const m of norm.matchAll(/\b([2-9]|ii|iii|iv|vi|vii|viii|parte?\s*[2-9]|chapter\s*[2-9]|vol\s*[2-9]|reloaded|revolutions|romulus|rebirth|doom|doomsday)\b/g)) {
    markers.add(m[1].replace(/\s+/g, ''));
  }
  return markers;
}

function scoreYouTubeCandidate(item, searchTitle, expectedYear) {
  const vidTitleRaw = item?.snippet?.title || '';
  const channelRaw = item?.snippet?.channelTitle || '';
  const vidTitle = normalizeKey(vidTitleRaw);
  const vidAlnum = normalizeAlnumWords(vidTitleRaw);
  const channel = normalizeKey(channelRaw);

  // Rejeita imediatamente vídeos não-oficiais / ruído / fake
  if (REJECTED_TITLE_TERMS.some((bad) => vidTitle.includes(bad) || channel.includes(bad))) {
    return -999;
  }

  let score = 0;
  const requestedTokens = getCoreTokens(searchTitle);
  const videoTokenSet = new Set(normalizeAlnumWords(vidTitleRaw).split(' '));
  let matchedCount = 0;
  for (const tok of requestedTokens) {
    if (videoTokenSet.has(tok) || vidAlnum.includes(tok)) matchedCount += 1;
  }

  if (requestedTokens.length > 0) {
    const coverage = matchedCount / requestedTokens.length;
    if (coverage === 0) return -500;
    if (coverage < 0.5 && requestedTokens.length >= 2) score -= 45;
    else score += Math.round(coverage * 45);
  }

  // Penaliza sequências diferentes (ex: buscar "Alien" 1979 e vir "Alien Romulus", ou "Avatar" vir "Avatar 2")
  const reqMarkers = extractSequelMarkers(searchTitle);
  const vidMarkers = extractSequelMarkers(vidTitleRaw);
  for (const vm of vidMarkers) {
    if (!reqMarkers.has(vm)) {
      score -= 60;
    }
  }

  if (vidTitle.includes('trailer')) score += 40;
  else if (vidTitle.includes('teaser')) score += 15;
  else score -= 35;

  const isOfficialChannel = OFFICIAL_CHANNEL_PATTERNS.some((p) => channel.includes(p));
  if (isOfficialChannel) score += 50;

  if (vidTitle.includes('oficial') || vidTitle.includes('official')) score += 18;
  if (vidTitle.includes('dublado') || vidTitle.includes('legendado') || channel.includes('brasil')) score += 14;

  // Valida ano no título do vídeo
  if (expectedYear) {
    const yearsInTitle = [...vidTitleRaw.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) => Number(m[1]));
    if (yearsInTitle.length > 0) {
      if (yearsInTitle.some((y) => Math.abs(y - expectedYear) <= 2)) {
        score += 25;
      } else {
        score -= 45;
      }
    }
  }

  return score;
}

async function queryYouTubeBestId(searchTitle, expectedYear, ptBrPreferred) {
  const cleanTitle = searchTitle.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  const yearPart = expectedYear ? ` ${expectedYear}` : '';
  const query = ptBrPreferred
    ? `${cleanTitle}${yearPart} trailer oficial`
    : `${cleanTitle}${yearPart} official trailer`;

  const langParams = ptBrPreferred ? '&relevanceLanguage=pt&regionCode=BR' : '';
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&videoEmbeddable=true${langParams}&maxResults=8&key=${YOUTUBE_API_KEY}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    if (items.length === 0) return null;

    let bestItem = null;
    let bestScore = -Infinity;
    for (const item of items) {
      const s = scoreYouTubeCandidate(item, cleanTitle, expectedYear);
      if (s > bestScore) {
        bestScore = s;
        bestItem = item;
      }
    }

    if (bestItem?.id?.videoId && bestScore >= 35) {
      return bestItem.id.videoId;
    }
  } catch (err) {
    console.warn('Erro ao consultar YouTube Data API v3:', err);
  }
  return null;
}

/**
 * Resolve o ID verificado do YouTube para um filme/série considerando título e ano.
 * @param {string} title Título exibido no card/modal.
 * @param {string|number} year Ano de lançamento.
 * @returns {Promise<string|null>} ID de vídeo YouTube válido ou null se indisponível.
 */
export async function getYouTubeVideoId(title, year) {
  if (!title) return null;

  const expectedYear = parseStartYear(year);
  const cacheKey = `${normalizeAlnumWords(title)}_${expectedYear || 'any'}`;

  const cached = readPersistentCache(cacheKey);
  if (cached) return cached;

  // 1. Mapa curado com match exato + verificação de ano (zero falsos positivos por substring)
  const curatedId = lookupCuratedTrailer(title, expectedYear);
  if (curatedId) {
    writePersistentCache(cacheKey, curatedId);
    return curatedId;
  }

  // 2. Busca dinâmica ranqueada na YouTube Data API v3 (PT-BR primeiro, depois fallback oficial EN)
  const variants = extractTitleVariants(title);
  const searchTitle = variants.length > 1 ? variants[variants.length - 1] : variants[0];

  let foundId = await queryYouTubeBestId(searchTitle, expectedYear, true);
  if (!foundId) {
    foundId = await queryYouTubeBestId(searchTitle, expectedYear, false);
  }

  if (foundId) {
    writePersistentCache(cacheKey, foundId);
    return foundId;
  }

  return null;
}

export function buildYouTubeEmbedUrl(videoId) {
  if (!videoId) return '';
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`;
}

export function buildYouTubeWatchUrl(videoId, title, year) {
  if (videoId) return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const searchQuery = `${title || ''} ${year || ''} trailer oficial`.trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;
}

/**
 * Garante que um estado visual limpo apareça no modal caso o trailer não possa ser embutido.
 */
export function showTrailerFallbackOverlay(iframeEl, externalUrl, title) {
  const container = iframeEl?.parentElement;
  if (!container) return;

  iframeEl.removeAttribute('src');
  iframeEl.src = 'about:blank';

  let overlay = container.querySelector('#trailer-fallback-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'trailer-fallback-overlay';
    overlay.style.cssText = [
      'position:absolute', 'inset:0', 'z-index:4', 'display:flex',
      'flex-direction:column', 'align-items:center', 'justify-content:center',
      'gap:0.85rem', 'padding:1.5rem', 'text-align:center',
      'background:radial-gradient(circle at top, rgba(255,255,255,0.06), rgba(10,12,18,0.96))',
      'color:#e7e5e4'
    ].join(';');
    container.appendChild(overlay);
  }

  overlay.innerHTML = '';
  const heading = document.createElement('strong');
  heading.style.cssText = 'font-size:1rem;color:#fafaf9;';
  heading.textContent = `Não foi possível carregar o player embutido para "${title}".`;

  const sub = document.createElement('p');
  sub.style.cssText = 'margin:0;font-size:0.84rem;color:#a8a29e;max-width:420px;';
  sub.textContent = 'Você pode assistir ao trailer oficial diretamente no YouTube clicando abaixo.';

  const link = document.createElement('a');
  link.href = externalUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'btn btn-primary btn-sm';
  link.style.cssText = 'border-radius:999px;padding:0.55rem 1.25rem;text-decoration:none;font-weight:700;';
  link.textContent = 'Abrir Trailer no YouTube ↗';

  overlay.append(heading, sub, link);
  overlay.classList.remove('hidden');
  overlay.style.display = 'flex';
}

export function hideTrailerFallbackOverlay(iframeEl) {
  const overlay = iframeEl?.parentElement?.querySelector('#trailer-fallback-overlay');
  if (overlay) {
    overlay.style.display = 'none';
  }
}
