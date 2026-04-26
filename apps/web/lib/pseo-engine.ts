export const industries = [
  'Retail', 'E-commerce', 'Healthcare', 'Finance', 'Education', 'Manufacturing',
  'Technology', 'Software', 'SaaS', 'Real Estate', 'Construction', 'Hospitality',
  'Travel', 'Food & Beverage', 'Logistics', 'Transportation', 'Automotive',
  'Aerospace', 'Energy', 'Telecommunications', 'Media & Entertainment',
  'Publishing', 'Advertising', 'Marketing', 'Legal', 'Consulting',
  'Accounting', 'Insurance', 'Non-Profit', 'Government', 'Agriculture',
  'Mining', 'Pharmaceuticals', 'Biotechnology', 'Chemicals', 'Defense',
  'Fashion', 'Beauty', 'Fitness', 'Sports', 'Gaming', 'Music', 'Art & Design',
  'Architecture', 'Interior Design', 'Photography', 'Videography', 'Events',
  'Weddings', 'Catering', 'Cleaning Services', 'Landscaping', 'Plumbing',
  'Electrical', 'HVAC', 'Pest Control', 'Security', 'Janitorial',
  'Pet Care', 'Veterinary', 'Childcare', 'Eldercare', 'Social Services',
  'Mental Health', 'Dental', 'Orthodontics', 'Optometry', 'Chiropractic',
  'Physical Therapy', 'Massage Therapy', 'Spa & Salon', 'Barbershop',
  'Tattoo & Piercing', 'Dry Cleaning', 'Laundromat', 'Tailoring',
  'Shoe Repair', 'Auto Repair', 'Car Wash', 'Towing', 'Car Rental',
  'Rideshare', 'Delivery', 'Courier', 'Moving Services', 'Storage',
  'Waste Management', 'Recycling', 'Renewable Energy', 'Solar Power',
  'Wind Power', 'Water Treatment', 'Environmental Consulting',
  'Forestry', 'Fisheries', 'Aquaculture', 'Dairy', 'Poultry', 'Livestock'
];

export const roles = [
  'CEO', 'CTO', 'CFO', 'CMO', 'COO', 'CIO', 'CISO', 'CHRO',
  'VP of Engineering', 'VP of Sales', 'VP of Marketing', 'VP of Product',
  'Director of Engineering', 'Director of Sales', 'Director of Marketing',
  'Director of Product', 'Engineering Manager', 'Sales Manager',
  'Marketing Manager', 'Product Manager', 'Project Manager',
  'Program Manager', 'Scrum Master', 'Agile Coach', 'Software Engineer',
  'Senior Software Engineer', 'Staff Software Engineer',
  'Principal Software Engineer', 'Frontend Engineer', 'Backend Engineer',
  'Full Stack Engineer', 'DevOps Engineer', 'Site Reliability Engineer',
  'Data Engineer', 'Data Scientist', 'Machine Learning Engineer',
  'AI Engineer', 'Security Engineer', 'QA Engineer', 'Test Engineer',
  'UI/UX Designer', 'Product Designer', 'Graphic Designer',
  'Web Designer', 'UX Researcher', 'Content Strategist',
  'Technical Writer', 'Copywriter', 'Sales Representative',
  'Account Executive', 'Business Development Representative'
];

export const features = [
  'Task Management', 'Project Planning', 'Time Tracking', 'Resource Allocation',
  'Budgeting', 'Invoicing', 'Billing', 'Payment Processing',
  'CRM', 'Lead Management', 'Pipeline Management', 'Sales Forecasting',
  'Email Marketing', 'Marketing Automation', 'Campaign Management',
  'Social Media Management', 'SEO Tools', 'Analytics & Reporting',
  'Dashboarding', 'Data Visualization', 'Document Management',
  'File Sharing', 'Collaboration', 'Team Chat', 'Video Conferencing',
  'Webinars', 'Event Management', 'Ticketing', 'Help Desk',
  'Customer Support', 'Knowledge Base', 'Live Chat', 'Chatbots',
  'Inventory Management', 'Order Management', 'Supply Chain Management',
  'Warehouse Management', 'Shipping & Fulfillment', 'Procurement',
  'Vendor Management', 'Contract Management', 'HR Management',
  'Applicant Tracking', 'Onboarding', 'Performance Management',
  'Payroll', 'Benefits Administration', 'Employee Engagement',
  'Learning Management', 'Course Creation'
];

export const competitors = [
  'Salesforce', 'HubSpot', 'Zendesk', 'Jira', 'Asana', 'Monday.com',
  'Trello', 'ClickUp', 'Notion', 'Slack', 'Microsoft Teams',
  'Zoom', 'Google Workspace', 'Mailchimp', 'ActiveCampaign',
  'Shopify', 'WooCommerce', 'Magento', 'BigCommerce', 'Stripe',
  'PayPal', 'Square', 'QuickBooks', 'Xero', 'FreshBooks',
  'Workday', 'BambooHR', 'Gusto', 'Rippling', 'ADP',
  'ServiceNow', 'Datadog', 'New Relic', 'Splunk', 'AWS',
  'Google Cloud', 'Microsoft Azure', 'DigitalOcean', 'Heroku',
  'Vercel', 'Netlify', 'Cloudflare', 'Fastly', 'Akamai',
  'Snowflake', 'Databricks', 'Confluent', 'MongoDB', 'Redis'
];

const slugify = (text: string) => {
  return text
    .toLowerCase()
    .replace(/[^\w ]+/g, '')
    .replace(/ +/g, '-');
};

export const blogs = industries.flatMap(industry =>
  roles.flatMap(role =>
    features.map(feature => ({
      type: 'blog' as const,
      industry,
      role,
      feature,
      slug: slugify(`how-${role}-in-${industry}-use-${feature}`)
    }))
  )
);

export const tutorials = features.flatMap(feature =>
  competitors.map(competitor => ({
    type: 'tutorial' as const,
    feature,
    competitor,
    slug: slugify(`how-to-setup-${feature}-alternative-to-${competitor}`)
  }))
);

export const solutions = competitors.flatMap(competitor =>
  features.map(feature => ({
    type: 'solution' as const,
    competitor,
    feature,
    slug: slugify(`${competitor}-alternative-for-${feature}`)
  }))
);

const allUrls = [
  ...blogs.map(b => `/blog/${b.slug}`),
  ...tutorials.map(t => `/tutorials/${t.slug}`),
  ...solutions.map(s => `/solutions/${s.slug}`)
];

export const TOTAL_URLS = allUrls.length;

export const getSitemapUrls = (start: number, end: number) => {
  return allUrls.slice(start, end).map(url => ({
    url: `https://stepup-online.net${url}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8
  }));
};

export const parseBlogSlug = (slug: string) => {
  return blogs.find(b => b.slug === slug);
};

export const parseTutorialSlug = (slug: string) => {
  return tutorials.find(t => t.slug === slug);
};

export const parseSolutionSlug = (slug: string) => {
  return solutions.find(s => s.slug === slug);
};
