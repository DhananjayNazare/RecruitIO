-- ============================================================
--  RecruitIO  —  Seed Data  (runs once via init script)
-- ============================================================

-- Users (passwords are plain for demo; in prod use bcrypt in the app)
INSERT INTO users (id, name, email, password, role, dept, title, avatar, active) VALUES
  ('u1','Alex Morgan',     'admin@recruit.io',       'admin123', 'admin',          'Engineering', 'VP Engineering',          'AM', TRUE),
  ('u2','Sarah Chen',      'recruiter@recruit.io',   'pass123',  'recruiter',       'HR',          'Senior Recruiter',        'SC', TRUE),
  ('u3','James Wilson',    'manager@recruit.io',     'pass123',  'hiring_manager',  'Engineering', 'Engineering Manager',     'JW', TRUE),
  ('u4','Priya Patel',     'interviewer@recruit.io', 'pass123',  'interviewer',     'Engineering', 'Senior Engineer',         'PP', TRUE),
  ('u5','Marcus Reed',     'candidate@recruit.io',   'pass123',  'candidate',       NULL,          NULL,                      'MR', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Jobs
INSERT INTO jobs (id, title, dept, location, type, status, salary, applicants, posted, manager_id) VALUES
  ('j1','Senior Frontend Engineer',    'Engineering', 'Remote',        'Full-time',  'published', '$120k–$160k', 48, '2024-01-15', 'u3'),
  ('j2','Product Manager',             'Product',     'San Francisco', 'Full-time',  'published', '$140k–$180k', 31, '2024-01-18', 'u3'),
  ('j3','UX/UI Designer',              'Design',      'Hybrid',        'Full-time',  'published', '$95k–$130k',  22, '2024-01-20', 'u3'),
  ('j4','Backend Engineer (Go/Rust)',  'Engineering', 'Remote',        'Full-time',  'published', '$130k–$170k', 19, '2024-01-22', 'u3'),
  ('j5','Data Scientist',              'Analytics',   'New York',      'Full-time',  'draft',     '$125k–$155k',  0, NULL,         'u3'),
  ('j6','DevOps Engineer',             'Engineering', 'Remote',        'Contract',   'published', '$85–$110/hr',  8, '2024-01-25', 'u3')
ON CONFLICT (id) DO NOTHING;

-- Candidates
INSERT INTO candidates (id, name, email, phone, job_id, stage, score, source, applied, avatar, skills) VALUES
  ('c1','Olivia Turner',  'olivia.t@email.com',    '+1 415 555 0101', 'j1','Interview', 92, 'LinkedIn',    '2024-01-16', 'OT', '["React","TypeScript","GraphQL","Node.js"]'),
  ('c2','Daniel Park',    'daniel.p@email.com',    '+1 628 555 0142', 'j1','Screening', 78, 'Referral',    '2024-01-17', 'DP', '["Vue.js","JavaScript","CSS","Webpack"]'),
  ('c3','Aisha Williams', 'aisha.w@email.com',     '+1 510 555 0193', 'j2','Offer',     95, 'Direct',      '2024-01-19', 'AW', '["Product Strategy","Agile","SQL","Figma"]'),
  ('c4','Liam Johnson',   'liam.j@email.com',      '+1 212 555 0174', 'j2','Interview', 85, 'LinkedIn',    '2024-01-20', 'LJ', '["Roadmapping","OKRs","User Research","Jira"]'),
  ('c5','Emma Davis',     'emma.d@email.com',      '+1 650 555 0165', 'j3','Applied',   70, 'Indeed',      '2024-01-21', 'ED', '["Figma","Adobe XD","Prototyping","CSS"]'),
  ('c6','Noah Garcia',    'noah.g@email.com',      '+1 415 555 0186', 'j4','Screening', 88, 'GitHub',      '2024-01-23', 'NG', '["Go","Rust","PostgreSQL","Docker","K8s"]'),
  ('c7','Sophia Martinez','sophia.m@email.com',    '+1 408 555 0127', 'j1','Applied',   65, 'AngelList',   '2024-01-24', 'SM', '["React","JavaScript","HTML","CSS"]'),
  ('c8','Marcus Reed',    'candidate@recruit.io',  '+1 347 555 0148', 'j6','Interview', 82, 'Direct Apply','2024-01-16', 'MR', '["AWS","Terraform","Docker","CI/CD","Python"]')
ON CONFLICT (id) DO NOTHING;

-- Interviews
INSERT INTO interviews (id, candidate_id, job_id, type, date, time, duration, interviewer, interviewer_id, status) VALUES
  ('i1','c1','j1','Technical Screen',    '2024-02-01','10:00','60','Priya Patel','u4','Completed'),
  ('i2','c1','j1','System Design',       '2024-02-08','14:00','90','Priya Patel','u4','Scheduled'),
  ('i3','c3','j2','Product Case Study',  '2024-02-03','11:00','60','James Wilson','u3','Completed'),
  ('i4','c3','j2','Executive Interview', '2024-02-10','15:00','45','Alex Morgan','u1','Scheduled'),
  ('i5','c4','j2','Phone Screen',        '2024-02-05','09:00','30','Sarah Chen','u2','Completed'),
  ('i6','c6','j4','Technical Screen',    '2024-02-07','13:00','60','Priya Patel','u4','Scheduled'),
  ('i7','c8','j6','Technical Screen',    '2024-02-09','11:00','60','Priya Patel','u4','Scheduled')
ON CONFLICT (id) DO NOTHING;

-- Offers
INSERT INTO offers (id, candidate_id, job_id, salary, equity, bonus, start_date, expiry_date, status, created_by) VALUES
  ('o1','c3','j2','$165,000','0.10%','$20,000','2024-03-01','2024-02-17','Pending','u1'),
  ('o2','c1','j1','$145,000','0.08%','$15,000','2024-03-15','2024-02-20','Pending','u2')
ON CONFLICT (id) DO NOTHING;

-- Default settings
INSERT INTO settings (id, data) VALUES (1, '{
  "jobBoards": {
    "linkedin":  {"enabled": true,  "apiKey": "", "apiSecret": ""},
    "indeed":    {"enabled": true,  "apiKey": "", "apiSecret": ""},
    "glassdoor": {"enabled": false, "apiKey": "", "apiSecret": ""},
    "github":    {"enabled": false, "apiKey": "", "apiSecret": ""}
  },
  "workflows": {
    "requisitionLevels": "3",
    "offerLevels": "2",
    "slaHours": "48",
    "autoRejectDays": "30"
  },
  "branding": {
    "primaryColor": "#f59e0b",
    "accentColor": "#3b82f6",
    "logoText": "RecruitIO",
    "tagline": "Enterprise Applicant Tracking System"
  },
  "notifications": {
    "emailOnApply": true,
    "emailOnAdvance": true,
    "emailOnOffer": true,
    "slackIntegration": false
  },
  "comms": {
    "emailProvider": "smtp",
    "smtpHost": "smtp.gmail.com",
    "smtpPort": "587",
    "smtpUser": "",
    "smtpPass": "",
    "smsEnabled": false,
    "smsProvider": "twilio",
    "twilioSid": "",
    "twilioToken": "",
    "twilioFrom": "",
    "callEnabled": false,
    "reminderEnabled": true,
    "reminderHours": "24"
  }
}') ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data;
