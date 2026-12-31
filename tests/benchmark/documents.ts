// Deterministic synthetic résumés. The same seed always gives the same bytes of text.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const given = ['Ada', 'Bram', 'Chloe', 'Dev', 'Ewa', 'Femi', 'Gita', 'Hugo', 'Iris', 'Joao'];
const family = ['Archer', 'Bloom', 'Castro', 'Dunn', 'Evers', 'Frost', 'Grant', 'Hale', 'Iqbal', 'Jensen'];
const skills = ['Java', 'SQL', 'Node.js', 'Docker', 'Kubernetes', 'Python', 'React', 'Excel', 'Go', 'C#'];
const verbs = ['Built', 'Maintained', 'Redesigned', 'Migrated', 'Tested', 'Documented'];
const things = ['billing services', 'stock reports', 'booking tools', 'audit logs', 'partner feeds'];

export function resumes(total: number, seed = 20261231) {
  const next = random(seed);
  const pick = <T>(items: T[]) => items[Math.floor(next() * items.length)];
  return Array.from({ length: total }, (_, i) =>
    [
      pick(given) + ' ' + pick(family),
      'Software Developer',
      'person' + i + '@example.test',
      1 + Math.floor(next() * 12) + ' years of experience in software delivery.',
      ...Array.from({ length: 24 }, (_, row) =>
        [pick(verbs), pick(things), 'with', pick(skills), 'and', pick(skills), 'for team', i + '-' + row + '.'].join(' '),
      ),
      'Skills: ' + [pick(skills), pick(skills), pick(skills)].join(', '),
    ].join('\n'),
  );
}
