// Contact details are displayed separately and never supplied as search terms.
const emailPattern = /[\w.%+-]{1,64}@[\w.-]{1,190}\.[a-z]{2,24}\b/i;
const titlePattern =
  /\b(developer|engineer|designer|analyst|scientist|specialist|manager|director|consultant|lead|architect|recruiter|intern|accountant|writer|associate|executive|technician|teacher|officer|administrator|strategist|nurse|researcher|programmer|marketer)\b/i;
const heading =
  /\b(skills?|education|profile|career|summary|experience|contact|phone|email|curriculum|vitae|résumé|resume|objective|projects?|employment|background|portfolio|about|location|qualifications?|expertise|professional|personal|certifications?|remote|address|years?|linkedin|github)\b/i;
// A dash only separates a label from its value when a space or number follows it.
// "Contact-centre agent" and "Mobile-first pages" are work, not contact fields.
const personalField =
  /^(?:full name|name|gender|sex|age|location|address|city|dob|date of birth|nationality|marital status|religion|pronouns|citizenship|email|e-mail|contact|(?:mobile|phone)(?!\s*[:\-–—]\s*\p{L}))\s*(?::|[-–—](?=[\s\d+(]))/iu;
const bareDomain =
  /^(?!(?:asp|ado|vb)\.net\b)(?:[a-z\d-]+\.)+(?:com|net|org|dev|io|me|app|co|info|site|tech|in|uk)(?:\/\S*)?[,;)]*$/i;
const contactLine = /\S@\S|https?:\/\/|www\.|^(?:portfolio|website|web|site|blog)\s*[:\-–—]/i;
const degree =
  /\b(bachelor|master|ph\.?d|doctorate|b\.?\s?(sc|tech|eng|s|a)|m\.?\s?(sc|tech|eng|ba|s|a)|diploma)\b/i;
const skillList =
  /\b(react|typescript|javascript|java|sql|python|kubernetes|css|html|aws|docker|angular|nodejs|excel|linux|worked|built|led|developed|designed|managed)\b/i;

function findName(lines: string[]) {
  const explicit = /^(?:full\s+)?name\s*[:\-]\s*/i;
  const labelled = lines.slice(0, 10).find((line) => explicit.test(line));
  for (const line of labelled ? [labelled] : lines.slice(0, 6)) {
    if (
      /^(?:technical )?(skills?|work experience|education|projects?|professional summary)\b/i.test(line)
    )
      break;
    const name = line
      .replace(explicit, '')
      .replace(/^(?:curriculum vitae|résumé|resume)\s*[:\-]\s*/i, '')
      .split(/\s[–—-]\s|[|•,:;]|\s(?:email|phone|mobile|contact|\S{1,64}@)/i)[0]
      .trim();
    if (!name || name.length > 70 || titlePattern.test(name) || heading.test(name) || degree.test(name))
      continue;
    const words = name.split(/\s+/);
    // "Morgan Docker" above an email address is a person. "React TypeScript" is a skill list.
    const skillWords = words.filter((word) => skillList.test(word)).length;
    const heads =
      line === lines[0] &&
      skillWords < words.length &&
      lines.slice(1, 5).some((item) => emailPattern.test(item));
    if (!explicit.test(line) && skillWords && !(heads && skillWords === 1)) continue;
    if (words.length === 1 && !explicit.test(line)) continue;
    if (words.length <= 5 && words.every((word) => /^\p{L}[\p{L}\p{M}.'’\-]*$/u.test(word))) {
      return { name, line };
    }
  }
}

function findPhone(header: string) {
  for (const [phone] of header.matchAll(/(?<!\d)(?:\+|\()?\d[\d .()\-]{6,24}\d(?!\d)/g)) {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15 || /^(?:19|20)\d\d\s*-\s*(?:19|20)\d\d$/.test(phone))
      continue;
    if (/^(?:\d{1,2}[-.]\d{1,2}[-.]\d{2,4}|\d{4}[-.]\d{1,2}[-.]\d{1,2})$/.test(phone)) continue;
    return phone;
  }
}

export function excerpt(line: string, offset = 0) {
  if (line.length <= 200) return line;
  const start = Math.max(0, Math.min(offset - 70, line.length - 200));
  return (start ? '…' : '') + line.slice(start, start + 200) + (start + 200 < line.length ? '…' : '');
}

// Join a sentence that a PDF or text export wrapped onto the next line. Only an
// unfinished line followed by an obvious continuation qualifies, so that separate
// list entries keep their own context.
function joinWrapped(rows: string[][]) {
  const joined: string[] = [];
  let previous = '';
  for (const row of rows) {
    row.forEach((part, i) => {
      const continues =
        i === 0 &&
        previous &&
        !/[.!?:;]$/.test(previous) &&
        (/^\p{Ll}/u.test(part) ||
          /(?:,|\b(?:and|or|of|in|with|to|for|using|the|a|an))$/i.test(previous));
      if (continues) joined[joined.length - 1] += ' ' + part;
      else joined.push(part);
    });
    previous = row.at(-1) ?? '';
  }
  return joined;
}

export function readProfile(text: string) {
  // Some PDFs flatten adjacent contact fields into a single text run.
  const lines = text
    .normalize('NFKC')
    .split(
      /\r?\n|[ \t](?=(?:full name|name|e-?mail|phone|mobile|location|age|skills|experience|education|summary):)/i,
    )
    .map((line) => line.trim())
    .filter(Boolean);
  const identity = findName(lines);
  const header = lines.slice(0, 15).join('\n').slice(0, 2500);
  const email = header.match(emailPattern)?.[0];
  const phone = findPhone(header);
  const location = header
    .match(/^(?:location|city|based in)\b[ \t]*[:\-]?[ \t]*([^|\n•]{2,80})/im)?.[1]
    ?.trim();
  const rows = lines.map((line) => {
    // Break the line where contact details are removed so every excerpt stays verbatim.
    const clean = (identity?.line === line ? line.replace(identity.name, '|') : line).replace(
      /\S+/g,
      (word) =>
        /@|https?:\/\/|www\.|linkedin\.com\/|github\.com\//i.test(word) ||
        (bareDomain.test(word) && contactLine.test(line))
          ? '|'
          : word,
    );
    return clean
      .split(/[|•]/)
      .map((part) => part.trim())
      .filter((part) => part && !personalField.test(part));
  });
  const searchable = rows.flat();
  const role = searchable
    .slice(0, 8)
    .find(
      (line) =>
        line.length <= 80 && titlePattern.test(line) && !heading.test(line) && !line.includes('@'),
    )
    ?.replace(/^(?:role|title|position)\s*:\s*/i, '');
  const education = searchable.find((line) => degree.test(line) || /^education:\s*\S+/i.test(line));
  const certifications = searchable
    .filter((line) => /\bcertified\b|^certifications?:\s*\S+/i.test(line))
    .slice(0, 6)
    .map((line) => excerpt(line));
  return {
    searchable: joinWrapped(rows),
    profile: {
      name: identity?.name ?? 'Name not detected',
      email,
      phone,
      role: role || 'Role not specified',
      location: location || 'Not specified',
      education: education ? excerpt(education) : 'Not detected',
      certifications,
    },
  };
}

export function minimumYears(requirement: string): number {
  const match = requirement
    .trim()
    .match(
      /\b(\d{1,2}(?:\.\d+)?)\s*\+?\s*(?:(?:to|[-–—])\s*\d+\.?\d*\s*)?(years?|yrs?|months?|mos?)\b/i,
    );
  if (match) return Number(match[1]) / (/^m/i.test(match[2]) ? 12 : 1);
  return /^\d{1,2}(\.\d+)?(?:\+|\s*[-–—]\s*\d{1,2})?$/.test(requirement.trim())
    ? parseFloat(requirement)
    : 0;
}

// Wording that belongs to an employer describes the vacancy, not the applicant.
const advert = new RegExp(
  [
    "we(?:['’]re| are) (?:looking for|seeking|hiring) (?:an?|someone|people|candidates|experienced|skilled|talented)",
    'the (?:ideal|successful) candidate (?:must|should|will|has|is)',
    '(?:candidates?|applicants?) (?:must|should)',
    'you (?:must|should|will) (?:have|bring|need) (?:an?|at least|\\d+|strong|solid|proven|experience|knowledge)',
  ]
    .map((phrase) => '\\b' + phrase + '\\b')
    .join('|'),
  'i',
);
export function fromAdvert(line: string, offset: number) {
  const start = line
    .slice(Math.max(0, offset - 300), offset)
    .split(/[.!?]\s/)
    .at(-1);
  return advert.test(start + line.slice(offset, offset + 300).split(/[.!?](?:\s|$)/)[0]);
}

const numerals = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
const amount = '(\\d{1,2}(?:\\.\\d{1,2})?|' + numerals.join('|') + ')';
const durationRange = '(?:\\s*(?:[-–—]|to)\\s*' + amount + ')?';
const durations = new RegExp(
  '\\b' +
    amount +
    durationRange +
    '\\s*\\+?\\s*(years?|yrs?|months?|mos?)\\b' +
    // "2 years and 6 months" is one statement.
    '(?:(?<=y(?:ea)?rs?)\\s*(?:,|and|&)?\\s*(\\d{1,2})\\s*(?:months?|mos?)\\b)?',
  'gi',
);
// "Years of experience: 7" puts the number after the unit.
const labelledTotal = new RegExp(
  '\\b(?:years?|yrs?)\\s+(?:of\\s+)?(?:\\w+\\s+){0,2}experience\\s*[:\\-–—]\\s*' +
    amount +
    '\\b(?!\\s*(?:months?|mos?)\\b)',
  'gi',
);
const count = (value: string) => numerals.indexOf(value.toLowerCase()) + 1 || Number(value);

export function readExperience(lines: string[]) {
  let best: { years: number; priority: number; quote: string } | undefined;
  function consider(years: number, priority: number, line: string, offset: number) {
    if (years > 70 || fromAdvert(line, offset)) return;
    if (best && (priority < best.priority || (priority === best.priority && years <= best.years)))
      return;
    best = { years: Math.round(years * 100) / 100, priority, quote: excerpt(line, offset) };
  }
  for (const line of lines) {
    for (const match of line.matchAll(labelledTotal)) consider(count(match[1]), 2, line, match.index);
    for (const match of line.matchAll(durations)) {
      const [, first, upper, unit, months] = match;
      const value = count(first);
      if (upper && count(upper) < value) continue;
      const years = value / (/^m/i.test(unit) ? 12 : 1) + (upper ? 0 : Number(months ?? 0) / 12);
      const before = line.slice(Math.max(0, match.index - 50), match.index);
      const after = line.slice(match.index + match[0].length, match.index + match[0].length + 60);
      if (/^\s*[- ]?(old|of age|ago|degree|diploma|program(?:me)?|course|break)\b/i.test(after))
        continue;
      // Length of study, a contract or a company's history is not the applicant's tenure.
      if (
        /^\s*(?:in business|in operation|of (?:history|heritage|trading)|(?:of )?(?:combined|collective))\b/i.test(
          after,
        ) ||
        /\b(?:company|business|firm|agency|organi[sz]ation|employer) (?:with|has)(?: over| more than)?\s*$|\bcombined\s*$/i.test(
          before,
        )
      )
        continue;
      if ((after.match(degree)?.index ?? 9) < 2) continue;
      if (
        value > 1 &&
        /^(?:year|yr)$/i.test(unit) &&
        !/^\s*(?:$|[^\p{L}\s]|(?:of|as|in|with|at|for|work\w*|professional|career|track record|tenure)\b|(?:[\w-]+\s+){0,2}exp(?:erience)?\b)/iu.test(
          after,
        )
      )
        continue;
      if (
        /\b(age|aged|seeking|requires?|target|less than|under|next|within|up to)\s*[:\-]?\s*$/i.test(
          before,
        ) ||
        (upper &&
          /\bfrom\s*$/i.test(before) &&
          /\b(?:children|kids|pupils|students|patients|ages?)\b/i.test(before))
      )
        continue;
      const explicit =
        /\b(experience|exp|career|professional|working|worked|building|developing)\b/i.test(
          before + ' ' + after,
        ) || /^\s+as\s+(?!(?:an?\s+)?(?:[\w-]+\s+)?(?:student|volunteer|member)\b)\p{L}/iu.test(after);
      const contextual =
        /\b(of|as|in|with|at)\s+\S+/i.test(after) ||
        titlePattern.test(before + after) ||
        skillList.test(after);
      if (explicit || contextual) consider(years, explicit ? 2 : 1, line, match.index);
    }
  }
  return best;
}
