/* =====================================================================
   Careers: open roles
   ---------------------------------------------------------------------
   OPTION 1: live feed from Code2Hire (recommended)
     Set AF_JOBS_FEED to a URL that returns JSON: an array of roles in the
     same shape as below. The site then always shows Code2Hire's current
     openings. (Needs the site to be served over http/https.)

   OPTION 2: edit the list below by hand.

   Fields
     id          unique id
     title       role name
     team        BUILD | PEOPLE | SCALE | PROTECT  (colour of the card)
     location    e.g. "Bengaluru" / "Kuala Lumpur" / "Remote"
     type        "Full-time" / "Contract" / "Internship"
     experience  e.g. "4–7 yrs"
     status      "Hiring" or "Interviewing"
     isNew       true → Acky "delivers" this card when the board appears
     skills      used by "Find my fit"
     summary     3 short lines (what the person will do)
     jdUrl       the full JD on Code2Hire
     sample      true → shows a "SAMPLE" stamp. Remove once the role is real.

   ⚠  The roles below are SAMPLES so the board can be previewed.
      Replace them with real openings (or set AF_JOBS_FEED) before going live.
   ===================================================================== */
window.AF_JOBS_FEED = '';   // e.g. 'https://code2hire.ai/api/public/jobs'

window.AF_JOBS = [
  { id: 'sbe', title: 'Senior Backend Engineer', team: 'BUILD', location: 'Bengaluru', type: 'Full-time', experience: '4–7 yrs', status: 'Hiring', isNew: true,
    skills: ['Python', 'Flask', 'MySQL', 'APIs'],
    summary: ['Design and build APIs for our hiring products', 'Own services end to end, from design to deploy', 'Mentor engineers and review code'],
    jdUrl: 'https://code2hire.ai/', sample: true },
  { id: 'pd', title: 'Product Designer', team: 'BUILD', location: 'Bengaluru', type: 'Full-time', experience: '3–5 yrs', status: 'Hiring',
    skills: ['Figma', 'UX Research', 'Design Systems'],
    summary: ['Shape the Code2Hire candidate experience', 'Turn research into clear, simple flows', 'Grow our design system'],
    jdUrl: 'https://code2hire.ai/', sample: true },
  { id: 'fe', title: 'Frontend Developer (React)', team: 'BUILD', location: 'Remote', type: 'Full-time', experience: '2–4 yrs', status: 'Interviewing',
    skills: ['React', 'JavaScript', 'APIs'],
    summary: ['Build fast, accessible interfaces', 'Work closely with design and backend', 'Ship features every sprint'],
    jdUrl: 'https://code2hire.ai/', sample: true },
  { id: 'tar', title: 'Technical Recruiter', team: 'PEOPLE', location: 'Bengaluru', type: 'Full-time', experience: '2–5 yrs', status: 'Hiring',
    skills: ['Sourcing', 'Screening', 'Stakeholders'],
    summary: ['Hire engineers for fast-growing clients', 'Run screening with our AI agents', 'Keep candidates informed at every step'],
    jdUrl: 'https://code2hire.ai/', sample: true },
  { id: 'acc', title: 'Accounts Executive', team: 'SCALE', location: 'Kuala Lumpur', type: 'Full-time', experience: '1–3 yrs', status: 'Hiring',
    skills: ['Accounting', 'Reconciliation', 'Excel'],
    summary: ['Handle bookkeeping for client entities', 'Run monthly reconciliations', 'Support month-end close'],
    jdUrl: 'https://code2hire.ai/', sample: true },
  { id: 'soc', title: 'Security Analyst', team: 'PROTECT', location: 'Bengaluru', type: 'Contract', experience: '2–4 yrs', status: 'Interviewing',
    skills: ['SIEM', 'Monitoring', 'Compliance'],
    summary: ['Watch alerts and investigate incidents', 'Help clients meet compliance', 'Improve our monitoring playbooks'],
    jdUrl: 'https://code2hire.ai/', sample: true }
];
