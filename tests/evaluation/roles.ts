import type { Job } from '../../src/types';

const base: Job = {
  id: 'evaluation',
  title: 'Evaluation role',
  department: '',
  location: '',
  employmentType: 'full-time',
  status: 'open',
  description: 'Synthetic evaluation role.',
  requiredSkills: [],
  preferredSkills: [],
  experienceRequirement: '',
  otherCriteria: [],
  educationRequirement: '',
  certifications: [],
  responsibilities: [],
  createdAt: '',
  updatedAt: '',
  candidateCount: 0,
  interviewCount: 0,
  shortlistedCount: 0,
};

export const roles = {
  frontend: {
    ...base,
    title: 'Frontend Developer',
    requiredSkills: ['React', 'TypeScript', 'JavaScript', 'CSS', 'Accessibility'],
    preferredSkills: ['Next.js', 'GraphQL', 'Figma'],
    experienceRequirement: '3+ years',
  },
  backend: {
    ...base,
    title: 'Backend Developer',
    requiredSkills: ['Java', 'SQL', 'Node.js', 'REST API', 'Docker'],
    preferredSkills: ['C#', 'C++', 'C', 'Go', 'Kubernetes', '.NET'],
    experienceRequirement: '4 years',
  },
  data: {
    ...base,
    title: 'Data Analyst',
    requiredSkills: ['Python', 'SQL', 'Microsoft Excel', 'Data visualization', 'Statistics'],
    preferredSkills: ['R', 'Tableau', 'Power BI', 'Machine learning'],
    experienceRequirement: '2 years',
  },
  qa: {
    ...base,
    title: 'QA Automation Engineer',
    requiredSkills: ['Selenium', 'Playwright', 'API testing', 'Regression testing', 'Jira'],
    preferredSkills: ['Java', 'JavaScript', 'CI/CD', 'Cypress'],
    experienceRequirement: '3 years',
  },
  operations: {
    ...base,
    title: 'Operations Coordinator',
    requiredSkills: ['Inventory management', 'Excel', 'Scheduling', 'Procurement', 'Forklift'],
    preferredSkills: ['SAP', 'Lean', 'Power BI'],
    experienceRequirement: '5 years',
  },
  support: {
    ...base,
    title: 'Customer Support Specialist',
    requiredSkills: ['Zendesk', 'Customer service', 'Troubleshooting', 'Live chat', 'Salesforce'],
    preferredSkills: ['SQL', 'French', 'Excel'],
    experienceRequirement: '1 year',
  },
} satisfies Record<string, Job>;

export type RoleName = keyof typeof roles;
