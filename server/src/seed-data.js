// Sample workspace data loaded on first boot (only when the users table is empty).
export const SEED_PASSWORD = 'Ajaia@2026';

export const SEED_USERS = [
  { email: 'priya.sharma@ajaia.dev', name: 'Priya Sharma' },
  { email: 'arjun.mehta@ajaia.dev', name: 'Arjun Mehta' },
  { email: 'ananya.iyer@ajaia.dev', name: 'Ananya Iyer' },
  { email: 'rohan.deshmukh@ajaia.dev', name: 'Rohan Deshmukh' },
  { email: 'kavya.nair@ajaia.dev', name: 'Kavya Nair' },
];

// `shares` lists who besides the owner can open the document, and with which role.
export const SEED_DOCUMENTS = [
  {
    owner: 'priya.sharma@ajaia.dev',
    title: 'Q1 2027 Product Roadmap',
    createdDaysAgo: 21,
    updatedDaysAgo: 1,
    shares: [
      { user: 'arjun.mehta@ajaia.dev', role: 'editor' },
      { user: 'kavya.nair@ajaia.dev', role: 'viewer' },
    ],
    content: `<h1>Q1 2027 Product Roadmap</h1>
<p><strong>Owner:</strong> Priya Sharma · <strong>Status:</strong> <em>In review</em> · <strong>Last updated:</strong> 29 December 2026</p>
<h2>Goals for the quarter</h2>
<ul>
<li>Cut the time to create a first document for new teams from four minutes to under <strong>90 seconds</strong></li>
<li>Roll out sharing with view and edit roles to all pilot customers in Pune, Hyderabad and Bengaluru</li>
<li>Reach <strong>1,500 weekly active teams</strong> by 31 March 2027</li>
</ul>
<h2>Milestones</h2>
<ol>
<li><strong>15 January</strong> – Import for .docx and Markdown files available to all customers</li>
<li><strong>12 February</strong> – Version history and restore (beta)</li>
<li><strong>5 March</strong> – Export to PDF and Markdown</li>
</ol>
<h2>Risks</h2>
<blockquote><p>Concurrent editing is the biggest technical risk. We ship conflict detection first and real-time co-editing only after the pilot feedback from Hyderabad.</p></blockquote>
<p><u>Open question:</u> do we need Hindi and Tamil interface text before the March launch? Ananya to confirm with the design team by 10 January.</p>`,
  },
  {
    owner: 'priya.sharma@ajaia.dev',
    title: 'Customer Interview Notes – Bengaluru and Pune',
    createdDaysAgo: 14,
    updatedDaysAgo: 9,
    shares: [],
    content: `<h1>Customer Interview Notes – Bengaluru and Pune</h1>
<p><em>Six interviews with operations and finance teams, 14–18 December 2026.</em></p>
<h2>What we heard</h2>
<ul>
<li><strong>Version confusion:</strong> teams still email Word files around and lose track of the latest copy</li>
<li><strong>Approvals:</strong> finance teams want a read-only link they can send to auditors</li>
<li><strong>Language:</strong> three of the six teams asked for Hindi or Kannada support</li>
</ul>
<h2>Follow-ups</h2>
<ol>
<li>Share the roadmap with the two pilot customers in Pune</li>
<li>Book a second round with the finance team in Bengaluru</li>
</ol>
<blockquote><p>“We just want one place where everyone sees the same document.”</p></blockquote>`,
  },
  {
    owner: 'arjun.mehta@ajaia.dev',
    title: 'Sprint 24 Retrospective',
    createdDaysAgo: 4,
    updatedDaysAgo: 3,
    shares: [
      { user: 'priya.sharma@ajaia.dev', role: 'editor' },
      { user: 'rohan.deshmukh@ajaia.dev', role: 'editor' },
    ],
    content: `<h1>Sprint 24 Retrospective</h1>
<p><strong>Sprint:</strong> 15–26 December 2026 · <strong>Facilitator:</strong> Arjun Mehta · <strong>Attendees:</strong> 9</p>
<h2>What went well</h2>
<ul>
<li>.docx and Markdown import shipped two days ahead of plan</li>
<li>No production incidents for the third sprint in a row</li>
<li>Pairing between design and engineering cut review rounds from three to one</li>
</ul>
<h2>What did not go well</h2>
<ul>
<li>Two stories carried over because the staging database was down for a day</li>
<li>Acceptance criteria for sharing roles were unclear until mid-sprint</li>
</ul>
<h2>Action items</h2>
<ol>
<li><strong>Rohan</strong> – add regression tests for the share dialog by 5 January</li>
<li><strong>Priya</strong> – write acceptance criteria for version history before sprint planning</li>
<li><strong>Arjun</strong> – set up a second staging database <u>before</u> the next release freeze</li>
</ol>`,
  },
  {
    owner: 'ananya.iyer@ajaia.dev',
    title: 'Design System Audit',
    createdDaysAgo: 30,
    updatedDaysAgo: 6,
    shares: [{ user: 'arjun.mehta@ajaia.dev', role: 'viewer' }],
    content: `<h1>Design System Audit</h1>
<p><strong>Prepared by:</strong> Ananya Iyer · <strong>Scope:</strong> web app, 14 components reviewed</p>
<h2>Findings</h2>
<ul>
<li>Three different button heights are in use; standardise on 36 px</li>
<li>Error messages use inconsistent colours and tone</li>
<li>Several screens do not meet WCAG AA contrast for secondary text</li>
</ul>
<h2>Recommendations</h2>
<ol>
<li>Publish a single set of colour and spacing tokens</li>
<li>Add a visible focus ring to every interactive element</li>
<li>Localise the interface for Hindi and Tamil after the March launch</li>
</ol>
<blockquote><p>Target: finish the high-priority fixes before the Q1 release.</p></blockquote>`,
  },
  {
    owner: 'kavya.nair@ajaia.dev',
    title: 'Republic Day Campaign Brief',
    createdDaysAgo: 12,
    updatedDaysAgo: 5,
    shares: [{ user: 'priya.sharma@ajaia.dev', role: 'viewer' }],
    content: `<h1>Republic Day Campaign Brief</h1>
<p><strong>Owner:</strong> Kavya Nair · <strong>Live dates:</strong> 20–26 January 2027</p>
<h2>Objective</h2>
<p>Drive <strong>300 new team sign-ups</strong> during Republic Day week with a free-trial offer for small businesses in tier-2 cities.</p>
<h2>Channels</h2>
<ul>
<li>LinkedIn and Instagram posts in English and Hindi</li>
<li>WhatsApp broadcast to existing customers</li>
<li>Email newsletter to 12,000 subscribers</li>
</ul>
<h2>Budget</h2>
<p>Total spend capped at <strong>₹2,50,000</strong>, split <em>60% paid social, 25% content, 15% tools</em>.</p>`,
  },
  {
    owner: 'rohan.deshmukh@ajaia.dev',
    title: 'Release 2.4 QA Checklist',
    createdDaysAgo: 6,
    updatedDaysAgo: 2,
    shares: [{ user: 'arjun.mehta@ajaia.dev', role: 'editor' }],
    content: `<h1>Release 2.4 QA Checklist</h1>
<p><strong>QA lead:</strong> Rohan Deshmukh · <strong>Target release:</strong> 15 January 2027</p>
<h2>Functional checks</h2>
<ol>
<li>Create, rename and delete a document</li>
<li>Import a .docx, a .md and a .txt file</li>
<li>Share a document as viewer and as editor, then revoke access</li>
<li>Confirm that a viewer cannot edit or share</li>
</ol>
<h2>Browsers and devices</h2>
<ul>
<li>Chrome, Edge and Safari on desktop</li>
<li>Chrome on a mid-range Android phone</li>
</ul>
<h2>Sign-off</h2>
<p>The release is blocked until <u>all functional checks pass</u> on the staging build.</p>`,
  },
];
