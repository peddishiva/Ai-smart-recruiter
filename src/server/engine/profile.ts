// Contact details are displayed separately and never supplied as search terms.
const emailPattern = /[\w.%+-]{1,64}@[\w.-]{1,190}\.[a-z]{2,24}\b/i;
const titlePattern =
  /\b(developer|engineer|designer|analyst|scientist|specialist|manager|director|consultant|lead|architect|recruiter|intern|accountant|writer|associate|executive|technician|teacher|officer|administrator|strategist|nurse|researcher|programmer|marketer)\b/i;
const heading =
  /\b(skills?|education|profile|career|summary|experience|contact|phone|email|curriculum|vitae|résumé|resume|objective|projects?|employment|background|portfolio|about|location|qualifications?|expertise|professional|personal|certifications?|remote|address|years?|linkedin|github)\b/i;
const personalField =
  /^(?:full name|name|gender|sex|age|location|address|city|dob|date of birth|nationality|marital status|religion|pronouns|citizenship|email|e-mail|mobile|phone|contact)\s*[:\-]/i;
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
    if (!explicit.test(line) && skillList.test(name)) continue;
    const words = name.split(/\s+/);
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
  const searchable = lines.flatMap((line) => {
    const clean = (identity?.line === line ? line.replace(identity.name, '') : line).replace(
      /\S+/g,
      (word) => (/@|https?:\/\/|www\.|linkedin\.com\/|github\.com\//i.test(word) ? ' ' : word),
    );
    return clean
      .split(/[|•]/)
      .map((part) => part.trim())
      .filter((part) => part && !personalField.test(part));
  });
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
    searchable,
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

export function readExperience(lines: string[]) {
  let best: { years: number; priority: number; quote: string } | undefined;
  for (const line of lines) {
    const duration = /\b(\d{1,2}(?:\.\d{1,2})?)\s*\+?\s*(years?|yrs?|months?|mos?)\b/gi;
    for (const match of line.matchAll(duration)) {
      const years = Number(match[1]) / (/^m/i.test(match[2]) ? 12 : 1);
      const before = line.slice(Math.max(0, match.index - 50), match.index);
      const after = line.slice(match.index + match[0].length, match.index + match[0].length + 60);
      if (years > 70 || /^\s*[- ]?(old|of age|degree|program|course|break)\b/i.test(after)) continue;
      if (
        /\b(age|aged|seeking|requires?|target|less than|under|next|within|up to)\s*[:\-]?\s*$/i.test(
          before,
        )
      )
        continue;
      const explicit =
        /\b(experience|exp|career|professional|working|worked|building|developing)\b/i.test(
          before + ' ' + after,
        );
      const contextual =
        /\b(of|as|in|with|at)\s+\S+/i.test(after) ||
        titlePattern.test(before + after) ||
        skillList.test(after);
      if (!explicit && !contextual) continue;
      const priority = explicit ? 2 : 1;
      if (!best || priority > best.priority || (priority === best.priority && years > best.years)) {
        best = { years: Math.round(years * 100) / 100, priority, quote: excerpt(line, match.index) };
      }
    }
  }
  return best;
}
