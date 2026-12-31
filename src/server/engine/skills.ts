import { excerpt, fromAdvert } from './profile';

// Equivalences are explicit. Avoid substring matching (Java ≠ JavaScript,
// C ≠ C++, SQL ≠ NoSQL) and avoid treating related skills as interchangeable.
const vocabulary = [
  ['JavaScript', 'JS', 'ECMAScript', 'Java Script'],
  ['TypeScript', 'TS', 'Type Script'],
  ['React', 'ReactJS', 'React.js'],
  ['Node.js', 'NodeJS'],
  ['Next.js', 'NextJS'],
  ['Vue.js', 'VueJS', 'Vue'],
  ['Express.js', 'ExpressJS', 'Express'],
  ['NestJS', 'Nest.js'],
  ['AngularJS', 'Angular.js'],
  ['HTML', 'HTML5'],
  ['CSS', 'CSS3'],
  ['Tailwind CSS', 'TailwindCSS', 'Tailwind'],
  ['PostgreSQL', 'Postgres'],
  ['MongoDB', 'Mongo DB'],
  ['MySQL', 'My SQL'],
  ['C#', 'C sharp'],
  ['C++', 'C plus plus'],
  ['.NET', 'dotnet', 'dot net'],
  ['Go', 'Golang'],
  ['Kubernetes', 'K8s'],
  ['AWS', 'Amazon Web Services'],
  ['GCP', 'Google Cloud', 'Google Cloud Platform'],
  ['Azure', 'Microsoft Azure'],
  ['APIs', 'API'],
  ['REST API', 'REST APIs', 'RESTful API', 'RESTful APIs'],
  [
    'CI/CD',
    'continuous integration and continuous delivery',
    'continuous integration and continuous deployment',
  ],
  ['Machine learning', 'ML'],
  ['Artificial intelligence', 'AI'],
  ['Natural language processing', 'NLP'],
  ['Microsoft Excel', 'Excel', 'MS Excel'],
  ['Power BI', 'PowerBI'],
  ['Data visualization', 'Data visualisation'],
  ['UX', 'User experience'],
  ['UI', 'User interface'],
  ['Design systems', 'Design system'],
  ['Accessibility', 'a11y'],
  ['SEO', 'Search engine optimization'],
  ['Salesforce'],
  ['Java'],
  ['Python'],
  ['SQL'],
  ['Redis'],
  ['Django'],
  ['FastAPI'],
  ['Spring Boot'],
  ['Docker'],
  ['Terraform'],
  ['GraphQL'],
  ['Git'],
  ['Jenkins'],
  ['Linux'],
  ['Figma'],
  ['Tableau'],
  ['Angular'],
  ['Project management'],
  ['Product management'],
  ['Data analysis'],
  ['Recruiting'],
  ['Marketing'],
];

function tokens(text: string) {
  return text.matchAll(/\.net\b|[\p{L}\p{N}]+(?:\+\+|#)?/giu);
}

function key(text: string) {
  return Array.from(tokens(text.normalize('NFKC')), (token) => token[0].toLowerCase()).join(' ');
}

const aliases = new Map<string, string[]>();
for (const group of vocabulary) {
  const keys = [...new Set(group.map(key))];
  for (const term of keys) aliases.set(term, keys);
}

interface Occurrence {
  words: { text: string; offset: number; end: number }[];
  index: number;
  line: string;
}

// Words that are also skills. Each test receives the text on both sides and returns
// true when the surrounding words show the everyday meaning.
type Meaning = (before: string, after: string, word: string) => boolean;
const migration = /\b(?:from|migrat\w+|mov(?:ed|ing)|convert\w*|port(?:ed|ing)|switch\w*)\b/i;
// A capital in the middle of a sentence marks a product name rather than a verb.
const ordinary = (before: string, word: string) =>
  word === word.toLowerCase() || /(?:^|[.!?:;]\s*|(?:^|\s)[-–—*]\s*)$/.test(before);
const letter: Meaning = (before, after) =>
  // D.C., H.R., A/C, R&D, -20 °C, C-level and Class C.
  /(?:^|[^\p{L}\p{N}])\p{L}[.&/]$|°\s?$|-\d+\s?$/u.test(before) ||
  /^(?:[.&'’]\p{L}|\s?&\s?D\b|\/\d|-(?:level|suite|section)\b)/iu.test(after) ||
  /\b(?:vitamin|class|grade|hepatitis|category|type|series|section|building|block|tier|unit)\s$/i.test(before);
const everyday: Record<string, Meaning> = {
  c: (before, after, word) =>
    letter(before, after, word) || /\bobjective[- ]$/i.test(before) || /^ (?:sharp|plus plus)\b/i.test(after),
  r: letter,
  js: (before) => /(?:\.|\b(?:react|node|next|express|vue|angular|nest) )$/i.test(before),
  java: (_, after) => /^[- ]script\b/i.test(after),
  ml: (before, _, word) => word !== 'ML' && /(?:\d|\/|\bper|\ba)\s?$/i.test(before),
  go: (before, after, word) =>
    /^(?:-\p{L}|\s+(?:live|ahead)\b)/iu.test(after) ||
    (ordinary(before, word) &&
      /^\s+(?:to|above|beyond|through|for|into|back|the|out|over)\b/i.test(after)) ||
    (word === 'go' && !/(?:^|[,:/(]|\b(?:in|using|with))\s*$/i.test(before)),
  react: (before, after, word) =>
    ordinary(before, word) &&
    !migration.test(before) &&
    (/^\s+(?:to|quickly|calmly|fast|promptly|swiftly|rapidly|immediately|appropriately|effectively|well|under)\b/i.test(
      after,
    ) ||
      /\b(?:to|can|will|would|must|could|I|we|they|quickly)\s$/i.test(before)),
  excel: (before, after, word) =>
    ordinary(before, word) &&
    !/\b(?:use[ds]?|using|with|in)\s$/i.test(before) &&
    (/^\s+at\b/i.test(after) ||
      (/\b(?:I|to|who|we|they|and|always|consistently)\s$/i.test(before) &&
        /^\s+(?:in|under|when|as)\b/i.test(after))),
  express: (before, after, word) =>
    /\b(?:american|fedex|dhl)\s$/i.test(before) ||
    (word === 'express' && !migration.test(before) && /\b(?:to|clearly)\s$/i.test(before)) ||
    /^\s+(?:delivery|shipping|mail|lane|entry|trains?|couriers?|post|freight|interest|concerns?|ideas?)\b/i.test(
      after,
    ),
};

const practice =
  /\b(?:experienced?|exposure|knowledge|background|practice|training|familiar|comfortable|confident|worked|work|professional|commercial|production|formal|prior|previous|hands|on|much|any|real|paid|used|certified|trained|qualified|proficient|currently|yet|of|in|with|or|and)\b/gi;
const negative =
  /\b(?:no(?!-)|not(?! (?:only|just|merely)\b)|never|without|lack(?:s|ing)?|unfamiliar|(?:have|has|had|do|does|did|is|was|ca|wo)n['’]t|cannot|interested in|want to|yet to|would like to|(?<![-\w])learn|(?:eager|keen|hop(?:e|ing)|plan(?:ning)?|aim(?:ing)?) to (?:learn|pick up|use|try|study|explore|master|get into))\b/gi;

// Look for a negative phrase that governs the skill, before it or in the note after it.
function negated(before: string, after: string) {
  const clause = before.split(/[;!?]|\.\s|\bbut\b|\bhowever\b/i).at(-1) ?? '';
  if (/(?:^\s*|\b(?:am|currently|still|now)\s+)learning\b/i.test(clause)) return true;
  const last = Array.from(clause.matchAll(negative)).at(-1);
  if (last) {
    // "Without downtime using Docker" negates the downtime. "No experience using Docker"
    // negates the skill, because nothing but practice words stands in between.
    const between = clause.slice(last.index + last[0].length);
    const object = between.match(/^(.*)\b(?:using|while|whilst|via|through|by|when)\b/i)?.[1];
    if (!object || !/\p{L}/u.test(object.replace(practice, ''))) return true;
  }
  return /^\s*(?:[:(–—]|-(?=\s)|\bis\b)\s*(?:(?:none|nil|n\/a|no)\s*(?:$|[).,;])|no (?:[\w-]+ ){0,2}(?:experience|exposure|knowledge|background)\b|(?:not|never) (?:yet )?(?:used|tried|worked|touched|familiar|started|certified|trained)\b|(?:currently |still |now )?learning\s*(?:$|[).;]))/i.test(
    after,
  );
}

function indexSkills(lines: string[]) {
  const index = new Map<string, Occurrence[]>();
  for (const line of lines) {
    const words: Occurrence['words'] = [];
    for (const item of tokens(line)) {
      const word = item[0].toLowerCase();
      const position = words.push({ text: word, offset: item.index, end: item.index + item[0].length }) - 1;
      // "Python3" and "Java8" also name the unversioned skill.
      const unversioned = word.match(/^(\p{L}{3,})\d{1,2}$/u)?.[1];
      for (const term of unversioned ? [word, unversioned] : [word]) {
        const occurrences = index.get(term) ?? [];
        occurrences.push({ words, index: position, line });
        index.set(term, occurrences);
      }
    }
  }
  return index;
}

function findEvidence(index: Map<string, Occurrence[]>, keys: string[]) {
  for (const variant of keys) {
    const parts = variant.split(' ');
    for (const match of index.get(parts[0]) ?? []) {
      // The index already matched the first word, possibly without its version number.
      if (!parts.every((part, i) => !i || match.words[match.index + i]?.text === part)) continue;
      const { offset } = match.words[match.index];
      const { end } = match.words[match.index + parts.length - 1];
      const before = match.line.slice(Math.max(0, offset - 90), offset);
      const after = match.line.slice(end, end + 90);
      const word = match.line.slice(offset, end);
      if (parts.length === 1 && everyday[variant]?.(before, after, word)) continue;
      if (negated(before, after) || fromAdvert(match.line, offset)) continue;
      return excerpt(match.line, offset);
    }
  }
}

export function matchSkills(lines: string[], required: string[], preferred: string[]) {
  const index = indexSkills(lines);
  const seen = new Set<string>();
  function find(skills: string[]) {
    return skills.flatMap((label) => {
      const term = key(label);
      const variants = aliases.get(term) ?? [term];
      if (!term || seen.has(variants[0])) return [];
      seen.add(variants[0]);
      return [{ label: label.trim(), quote: findEvidence(index, variants) }];
    });
  }
  const requiredMatches = find(required);
  const preferredMatches = find(preferred);
  const additional = find(vocabulary.map((group) => group[0])).filter((item) => item.quote);
  return { requiredMatches, preferredMatches, additional };
}
