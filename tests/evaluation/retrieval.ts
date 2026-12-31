// Query-to-passage labels for the local MiniLM search. Relevance was decided from the
// text alone: the one passage a recruiter would want to see for that query.
export interface RetrievalCase {
  id: string;
  covers: string;
  resume: string;
  query: string;
  relevant: string;
}

const header = (name: string, phone: string) =>
  [name, name.split(' ')[0].toLowerCase() + '@example.test', 'Phone: ' + phone, 'Location: Springfield'].join('\n');

const engineer = [
  header('Aldo Marsh', '+1 (202) 555-0141'),
  'Moved a monolith to independently deployed services over nine months.',
  'Cut page load time in half by compressing images and splitting bundles.',
  'Set up alerts and on-call rotations after two major outages.',
  'Mentored four junior colleagues through weekly pairing.',
  'Organised the office football league.',
].join('\n');

const support = [
  header('Bea Lowell', '+1 (202) 555-0142'),
  'Contact center team lead coaching twelve agents on difficult conversations.',
  'Phone support for 60 broadband customers a day.',
  'Email marketing campaigns that raised renewals among lapsed subscribers.',
  'Address customer complaints within one working day and offer refunds.',
  'Kept the break room stocked.',
].join('\n');

const seller = [
  header('Cato Finch', '+1 (202) 555-0143'),
  '8 years finding new ways to drive revenue from existing accounts.',
  'Negotiated annual agreements with hospital purchasing departments.',
  'Prepared slides for quarterly board meetings.',
  'Volunteer coach for a youth swimming club.',
].join('\n');

const analyst = [
  header('Dora Quill', '+1 (202) 555-0144'),
  'Forecast weekly demand for perishable goods to reduce waste.',
  'Interviewed shoppers and turned their feedback into product changes.',
  'Checked supplier invoices against purchase orders every month.',
  'Wrote onboarding guides for new warehouse staff.',
  'Translated safety notices from Polish into English.',
].join('\n');

const filler = [
  'Attended the regional trade fair in spring',
  'Updated the shared holiday calendar for the floor',
  'Ordered stationery for the north office',
  'Arranged catering for the summer event',
  'Filed signed forms in the archive room',
];
const long = [
  header('Emil Stroud', '+1 (202) 555-0145'),
  ...Array.from({ length: 24 }, (_, i) => filler[i % filler.length] + ' in week ' + (i + 1) + '.'),
  'Designed a braking controller for electric trains and proved it met safety standards.',
  ...Array.from({ length: 24 }, (_, i) => filler[i % filler.length] + ' in week ' + (i + 25) + '.'),
].join('\n');

export const retrievalCases: RetrievalCase[] = [
  {
    id: 'microservices',
    covers: 'Paraphrase without shared keywords',
    resume: engineer,
    query: 'breaking a large application into microservices',
    relevant: 'Moved a monolith to independently deployed services over nine months.',
  },
  {
    id: 'web-performance',
    covers: 'Paraphrase',
    resume: engineer,
    query: 'frontend performance optimization',
    relevant: 'Cut page load time in half by compressing images and splitting bundles.',
  },
  {
    id: 'reliability',
    covers: 'Paraphrase',
    resume: engineer,
    query: 'incident response and monitoring',
    relevant: 'Set up alerts and on-call rotations after two major outages.',
  },
  {
    id: 'mentoring',
    covers: 'Paraphrase',
    resume: engineer,
    query: 'coaching less experienced developers',
    relevant: 'Mentored four junior colleagues through weekly pairing.',
  },
  {
    id: 'call-centre-lead',
    covers: 'Accomplishment that starts with the word Contact',
    resume: support,
    query: 'managing a call centre team',
    relevant: 'Contact center team lead coaching twelve agents on difficult conversations.',
  },
  {
    id: 'telephone-support',
    covers: 'Accomplishment that starts with the word Phone',
    resume: support,
    query: 'answering customer calls about internet service',
    relevant: 'Phone support for 60 broadband customers a day.',
  },
  {
    id: 'newsletters',
    covers: 'Accomplishment that starts with the word Email',
    resume: support,
    query: 'newsletter campaigns to win back customers',
    relevant: 'Email marketing campaigns that raised renewals among lapsed subscribers.',
  },
  {
    id: 'complaints',
    covers: 'Accomplishment that starts with the word Address',
    resume: support,
    query: 'resolving unhappy customers quickly',
    relevant: 'Address customer complaints within one working day and offer refunds.',
  },
  {
    id: 'account-growth',
    covers: 'Accomplishment that resembles a street address',
    resume: seller,
    query: 'growing sales with current clients',
    relevant: '8 years finding new ways to drive revenue from existing accounts.',
  },
  {
    id: 'contracts',
    covers: 'Paraphrase in another job context',
    resume: seller,
    query: 'healthcare contract negotiation',
    relevant: 'Negotiated annual agreements with hospital purchasing departments.',
  },
  {
    id: 'forecasting',
    covers: 'Paraphrase',
    resume: analyst,
    query: 'predicting inventory needs for fresh food',
    relevant: 'Forecast weekly demand for perishable goods to reduce waste.',
  },
  {
    id: 'user-research',
    covers: 'Paraphrase',
    resume: analyst,
    query: 'user research and customer interviews',
    relevant: 'Interviewed shoppers and turned their feedback into product changes.',
  },
  {
    id: 'accounts-payable',
    covers: 'Paraphrase',
    resume: analyst,
    query: 'accounts payable reconciliation',
    relevant: 'Checked supplier invoices against purchase orders every month.',
  },
  {
    id: 'long-document',
    covers: 'One relevant line among 48 unrelated ones, under the 64 passage limit',
    resume: long,
    query: 'safety critical embedded control systems for rail',
    relevant: 'Designed a braking controller for electric trains and proved it met safety standards.',
  },
];

// Contact details that must never come back as experience, in several common layouts.
export const contactOnly = [
  'Dana Example',
  'dana@example.test',
  'Email: dana@example.test',
  'E-mail - dana at example dot test',
  'Phone: +1 (212) 555-0123',
  'Phone 212 555 0123 ext 4',
  'Mobile: 07700 900123',
  'Tel. 020 7946 0100',
  'Contact: Lee Example, mother, 555 0100',
  'Address: 25 Sample Street, Springfield',
  'Address 25 Sample Street Springfield',
  '25 sample street, springfield',
  '123 Sunset Boulevard, Mountain View, California 94043',
  'Flat 4, 18 Station Road, Leeds',
  'Location: New York City',
  'Location New York City Metropolitan Area',
  'Date of birth: 4 May 1990',
  'Nationality: Irish and British',
  'Website: https://example.test/profile/page',
  'linkedin.com/in/dana-example-profile',
];
