import { excerpt } from './profile';

// Equivalences are explicit. Avoid substring matching (Java ≠ JavaScript,
// C ≠ C++, SQL ≠ NoSQL) and avoid treating related skills as interchangeable.
const vocabulary = [
  ['JavaScript', 'JS', 'ECMAScript'],
  ['TypeScript', 'TS'],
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
  words: string[];
  index: number;
  offset: number;
  line: string;
}

function indexSkills(lines: string[]) {
  const index = new Map<string, Occurrence[]>();
  for (const line of lines) {
    const words: string[] = [];
    for (const item of tokens(line)) {
      const word = item[0].toLowerCase();
      const position = words.push(word) - 1;
      const occurrences = index.get(word) ?? [];
      occurrences.push({ words, index: position, offset: item.index, line });
      index.set(word, occurrences);
    }
  }
  return index;
}

function findEvidence(index: Map<string, Occurrence[]>, keys: string[]) {
  for (const variant of keys) {
    const parts = variant.split(' ');
    for (const match of index.get(parts[0]) ?? []) {
      if (!parts.every((part, i) => match.words[match.index + i] === part)) continue;
      const prefix = match.line.slice(Math.max(0, match.offset - 90), match.offset);
      if (variant === 'js' && /(?:\.|\b(?:react|node|next|express|vue|angular|nest) )$/i.test(prefix))
        continue;
      if (
        variant === 'c' &&
        (/\bobjective[- ]$/i.test(prefix) ||
          /^c (?:sharp|plus plus)\b/i.test(match.line.slice(match.offset)))
      )
        continue;
      const before = prefix.split(/[;!?]|\.\s|\bbut\b|\bhowever\b/i).at(-1) ?? '';
      if (
        /\b(no|not(?! only)|never|without|lack|lacks|lacking|unfamiliar|learn|interested in|want to|haven't|don't)\b/i.test(
          before,
        )
      )
        continue;
      if (/(?:^\s*|\b(?:am|currently|still)\s+)learning\b/i.test(before)) continue;
      if (
        variant === 'go' &&
        /^go\s+(to|live|ahead|beyond|through|for|into|back)\b/i.test(match.line.slice(match.offset))
      )
        continue;
      return excerpt(match.line, match.offset);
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
