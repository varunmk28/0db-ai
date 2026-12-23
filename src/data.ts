import fintech from './assets/photos/fintech.jpg';
import legal from './assets/photos/legal.jpg';
import operations from './assets/photos/operations.jpg';
import behavioral from './assets/photos/behavioral.jpg';
import ev from './assets/photos/ev.jpg';

export const photos = { fintech, legal, operations, behavioral, ev };

const models = 'Proprietary Intelligence Models', foundation = 'Foundation';
export const modules: { id: string; name: string; blurb: string; href: string; group?: string }[] = [
  { id: 'behavioral-growth-ai', name: 'Behavioral & Growth AI', blurb: 'Behavioral intelligence for business growth.', href: '/platform#behavioral-growth-ai', group: models },
  { id: 'assessment-automation-ai', name: 'Assessment Automation AI', blurb: 'Streamline complex assessments.', href: '/platform#assessment-automation-ai', group: models },
  { id: 'agentic-ai-harness', name: 'Agentic AI Harness', blurb: 'Agents with memory, guardrails and human approvals.', href: '/agentic-ai-harness' },
  { id: 'data-matrix', name: 'Data Matrix', blurb: 'Discover, cleanse and govern enterprise data.', href: '/data-matrix' },
  { id: 'core-libraries', name: 'Core Libraries', blurb: 'Reusable enterprise technology capabilities.', href: '/platform#core-libraries', group: foundation },
  { id: 'secure-compliant-architecture', name: 'Secure & Compliant Architecture', blurb: 'Secure, scalable AI infrastructure.', href: '/platform#secure-compliant-architecture', group: foundation },
  { id: 'messaging-engine', name: 'Messaging Engine', blurb: 'Connect agents, applications and systems.', href: '/platform#messaging-engine', group: foundation },
  { id: 'workflow-orchestration', name: 'Workflow Orchestration', blurb: 'Coordinate tasks, decisions and approvals.', href: '/workflow-orchestration', group: foundation },
];

export const industries: { name: string; img: ImageMetadata; alt?: string; text: string; items: string[]; extra?: string }[] = [
  { name: 'Fintech', img: fintech, text: 'Every figure reconciles. Every system open to inspection.', items: ['Turnaround and credit diagnosis', 'Regulated multi-party payments', 'Fund and portfolio compliance'], extra: 'processed on a PCI-DSS stack with a SOC 2 Type II audit' },
  { name: 'Legal & Compliance', img: legal, text: 'Confidential work, defined steps, evidence and sign-off.', items: ['DPDPA and GDPR programs', 'Vendor due diligence', 'Investigations and e-discovery'] },
  { name: 'Operations', img: operations, alt: 'Two field inspectors reviewing a tablet in a freight yard', text: 'Connect physical infrastructure, transactions and auditable operational data.', items: ['EV charging payments', 'Chain of custody', 'Field inspections'] },
  { name: 'Behavioral Intelligence', img: behavioral, text: 'Data science on tap for operators rich in customer data.', items: ['Segmentation and loyalty', 'Dynamic offers', 'Sponsorship valuation'] },
];

export const cases: { client: string; about: string; img: ImageMetadata; alt?: string; title: string; challenge: string; built: string; result: string; tags: string[] }[] = [
  { client: 'Cowboi', about: '<4 weeks', img: fintech, title: 'Complex decision intelligence', challenge: 'Confidential financials; every figure traceable for boards and courts', built: 'Liquidity, forensic-risk, scenario and reporting modules behind human gates', result: 'Working product in under four weeks; first paid engagement complete', tags: ['Multi-source ingestion', 'Assessment Automation AI', 'Agentic workflows', 'Audit trails'] },
  { client: 'INDISEC', about: 'INDISEC', img: legal, title: 'Regulatory compliance platform', challenge: 'Ten statutory steps of India’s privacy law, each with evidence and sign-off', built: 'Legal-plus-AI platform backed by counsel, with regulatory logic engines', result: 'Global alternative asset manager signed; base for two more platforms', tags: ['Expert workflow automation', 'Regulatory logic engines', 'Audit trails'] },
  { client: 'SIRP', about: 'SIRP, INC', img: behavioral, title: 'AI sponsorship and analytics', challenge: 'Partner estimate of 2+ years and $3M+ to build in-house', built: 'Per-ticket segmentation, audience scoring and sponsor matching', result: 'Delivered in about six months on live ticketing data', tags: ['Behavioral intelligence', 'Data pipelines', 'Prediction engines'] },
  { client: 'ACDC Payments', about: 'ACDC PAYMENTS', img: ev, alt: 'Electric vehicle charging connector plugged into a car', title: 'EV charging payments', challenge: 'A certified payments platform for EV charging', built: 'Proven transaction core extended with QR, settlement and revenue sharing', result: '$12M+ processed; powering a third operator in Canada; PCI-DSS, SOC 2 Type II', tags: ['Payments infrastructure', 'Settlement', 'Compliance reporting'] },
];

export const logos: [string, string, number, number][] = [
  ['ACDC', 'acdc.svg', 160, 103], ['Cowboi', 'cowboi.svg', 481, 164], ['IndiSec', 'indisec.png', 534, 92], ['Rivo', 'rivo.svg', 238, 82],
  ['sirp.ai', 'sirp.svg', 199, 62], ['Regas', 'regas.svg', 480, 177], ['Tandrelio', 'tandrelio.png', 1200, 297], ['PayLift', 'paylift.svg', 347, 100],
];
