export const DEPARTMENTS = [
  {
    value: 'Road & Infrastructure Department',
    label: 'Road & Infrastructure Department',
    translationKey: 'road',
    defaultProblemType: 'Pothole',
    templateKey: 'road',
  },
  {
    value: 'Sanitation Department',
    label: 'Sanitation Department',
    translationKey: 'sanitation',
    defaultProblemType: 'Garbage Dump',
    templateKey: 'garbage',
  },
  {
    value: 'Electricity Department',
    label: 'Electricity Department',
    translationKey: 'electricity',
    defaultProblemType: 'Streetlight Fault',
    templateKey: 'streetlight',
  },
  {
    value: 'Water & Sewage Department',
    label: 'Water & Sewage Department',
    translationKey: 'water',
    defaultProblemType: 'Broken Drainage',
    templateKey: 'drainage',
  },
  {
    value: 'Parks & Environment Department',
    label: 'Parks & Environment Department',
    translationKey: 'parks',
    defaultProblemType: 'Fallen Tree',
    templateKey: 'parks',
  },
  {
    value: 'Pollution Control Department',
    label: 'Pollution Control Department',
    translationKey: 'pollution',
    defaultProblemType: 'Pollution Issue',
    templateKey: 'pollution',
  },
  {
    value: 'Traffic & Transport Department',
    label: 'Traffic & Transport Department',
    translationKey: 'traffic',
    defaultProblemType: 'Traffic Signal Issue',
    templateKey: 'traffic',
  },
  {
    value: 'General Municipal Department',
    label: 'General Municipal Department',
    translationKey: 'general',
    defaultProblemType: 'Other',
    templateKey: 'general',
  },
];

const PROBLEM_PRESETS = [
  { canonical: 'Pothole', translationKey: 'pothole', aliases: ['pothole', 'road damage'] },
  { canonical: 'Garbage Dump', translationKey: 'garbageDump', aliases: ['garbage dump', 'garbage', 'waste'] },
  { canonical: 'Streetlight Fault', translationKey: 'streetlightFault', aliases: ['streetlight fault', 'streetlight', 'street light'] },
  { canonical: 'Broken Drainage', translationKey: 'brokenDrainage', aliases: ['broken drainage', 'drainage'] },
  { canonical: 'Water Leakage', translationKey: 'waterLeakage', aliases: ['water leakage'] },
  { canonical: 'Fallen Tree', translationKey: 'fallenTree', aliases: ['fallen tree'] },
  { canonical: 'Pollution Issue', translationKey: 'pollutionIssue', aliases: ['pollution issue', 'noise & pollution issue'] },
  { canonical: 'Traffic Signal Issue', translationKey: 'trafficIssue', aliases: ['traffic signal issue'] },
  { canonical: 'Other', translationKey: 'other', aliases: ['other', 'civic infrastructure defect', 'civic infrastructure issue'] },
];

const departmentMap = {
  pothole: 'Road & Infrastructure Department',
  road: 'Road & Infrastructure Department',
  crack: 'Road & Infrastructure Department',
  asphalt: 'Road & Infrastructure Department',
  खड्डा: 'Road & Infrastructure Department',
  रस्ता: 'Road & Infrastructure Department',
  गड्ढा: 'Road & Infrastructure Department',
  सड़क: 'Road & Infrastructure Department',
  garbage: 'Sanitation Department',
  waste: 'Sanitation Department',
  trash: 'Sanitation Department',
  litter: 'Sanitation Department',
  dump: 'Sanitation Department',
  sanitation: 'Sanitation Department',
  कचरा: 'Sanitation Department',
  कचऱ्याचा: 'Sanitation Department',
  कूड़ा: 'Sanitation Department',
  कूड़े: 'Sanitation Department',
  स्वच्छता: 'Sanitation Department',
  streetlight: 'Electricity Department',
  light: 'Electricity Department',
  electrical: 'Electricity Department',
  pole: 'Electricity Department',
  पथदिवा: 'Electricity Department',
  दिवा: 'Electricity Department',
  विद्युत: 'Electricity Department',
  स्ट्रीटलाइट: 'Electricity Department',
  drainage: 'Water & Sewage Department',
  sewage: 'Water & Sewage Department',
  flood: 'Water & Sewage Department',
  water: 'Water & Sewage Department',
  pipe: 'Water & Sewage Department',
  गटार: 'Water & Sewage Department',
  ड्रेनेज: 'Water & Sewage Department',
  पाणी: 'Water & Sewage Department',
  पानी: 'Water & Sewage Department',
  नाली: 'Water & Sewage Department',
  tree: 'Parks & Environment Department',
  park: 'Parks & Environment Department',
  झाड: 'Parks & Environment Department',
  पेड़: 'Parks & Environment Department',
  उद्यान: 'Parks & Environment Department',
  noise: 'Pollution Control Department',
  pollution: 'Pollution Control Department',
  प्रदूषण: 'Pollution Control Department',
  traffic: 'Traffic & Transport Department',
  signal: 'Traffic & Transport Department',
  वाहतूक: 'Traffic & Transport Department',
  सिग्नल: 'Traffic & Transport Department',
  यातायात: 'Traffic & Transport Department',
};

const PRESET_PROBLEM_TYPES = new Set([
  '',
  'other',
  'civic infrastructure defect',
  'civic infrastructure issue',
  'pothole',
  'road damage',
  'garbage dump',
  'garbage',
  'waste',
  'streetlight fault',
  'streetlight',
  'street light',
  'broken drainage',
  'drainage',
  'water leakage',
  'fallen tree',
  'pollution issue',
  'noise & pollution issue',
  'traffic signal issue',
]);

/**
 * Suggest a department based on problem type string.
 * Matches keywords within the problemType.
 */
export const getDepartment = (problemType) => {
  if (!problemType) return 'General Municipal Department';
  const lower = problemType.toLowerCase();
  for (const [keyword, dept] of Object.entries(departmentMap)) {
    if (lower.includes(keyword)) {
      return dept;
    }
  }
  return 'General Municipal Department';
};

export const getLocalizedDepartment = (department, t) => {
  if (!department) return t('departments.general', 'General Municipal Department');
  const match = DEPARTMENTS.find((d) => d.value === department);
  return match ? t(`departments.${match.translationKey}`, match.label) : department;
};

export const getLocalizedStatus = (status = '', t) => {
  const s = String(status).trim().toLowerCase();
  if (!s) return t('statuses.pending', 'Pending');
  if (s === 'all') return t('statuses.all', 'All');
  if (s === 'pending') return t('statuses.pending', 'Pending');
  if (s === 'in progress') return t('statuses.inProgress', 'In Progress');
  if (s === 'resolved') return t('statuses.resolved', 'Resolved');
  if (s === 'escalated') return t('statuses.escalated', 'Escalated');
  if (s === 'submitted') return t('statuses.submitted', 'Submitted');
  if (s === 'open') return t('statuses.open', 'Open');
  if (s === 'routed') return t('statuses.routed', 'Routed');
  return status;
};

export const getLocalizedSeverity = (sev = '', t) => {
  const s = String(sev).trim().toLowerCase();
  if (s === 'all') return t('severity.all', 'All');
  if (s === 'high') return t('severity.high', 'High');
  if (s === 'low') return t('severity.low', 'Low');
  if (s === 'medium' || s === 'med') return t('severity.medium', 'Medium');
  return sev || t('severity.medium', 'Medium');
};

export const getLocalizedAuthorityBody = (authorityBody = '', t) => {
  if (!authorityBody || typeof t !== 'function') return authorityBody;
  if (/^Municipal Corporation\s+/i.test(authorityBody)) {
    return `${t('authorityTypes.municipal_corporation', 'Municipal Corporation')} ${authorityBody.replace(/^Municipal Corporation\s+/i, '')}`;
  }
  if (/^Gram Panchayat\s+/i.test(authorityBody)) {
    return `${t('authorityTypes.gram_panchayat', 'Gram Panchayat')} ${authorityBody.replace(/^Gram Panchayat\s+/i, '')}`;
  }
  if (/^Municipal Council\s+/i.test(authorityBody)) {
    return `${t('authorityTypes.municipal_council', 'Municipal Council')} ${authorityBody.replace(/^Municipal Council\s+/i, '')}`;
  }
  return authorityBody;
};

export const formatLocalizedNotification = (message = '', t) => {
  if (!message || typeof t !== 'function') return message;
  const m = message.match(/^Your complaint ["'](.+?)["'] is now (.+?)\.?$/i);
  if (!m) return message;
  const problem = getLocalizedProblemType(m[1], t);
  const status = getLocalizedStatus(m[2], t);
  return t('notifications.statusTemplate', 'Your complaint "{problem}" is now {status}.')
    .replace('{problem}', problem)
    .replace('{status}', status);
};

export const getLocalizedProblemType = (problemType = '', t) => {
  const norm = problemType.toLowerCase().trim();
  if (!norm) return '';
  const preset = PROBLEM_PRESETS.find((p) => p.aliases.includes(norm));
  if (preset && typeof t === 'function') {
    return t(`problems.${preset.translationKey}`, preset.canonical);
  }
  return problemType;
};

export const getCanonicalProblemType = (rawValue = '', t) => {
  const trimmed = rawValue.trim();
  const norm = trimmed.toLowerCase();
  if (!norm) return '';
  for (const preset of PROBLEM_PRESETS) {
    if (preset.aliases.includes(norm)) return preset.canonical;
    if (typeof t === 'function') {
      const translated = t(`problems.${preset.translationKey}`, preset.canonical);
      if (translated && translated.toLowerCase().trim() === norm) {
        return preset.canonical;
      }
    }
  }
  return trimmed;
};

export const getDefaultProblemTypeForDepartment = (department) => {
  const match = DEPARTMENTS.find((d) => d.value === department);
  return match ? match.defaultProblemType : 'Civic Infrastructure Issue';
};

export const isPresetProblemType = (problemType = '') =>
  PRESET_PROBLEM_TYPES.has(problemType.toLowerCase().trim());

function getTemplateKey({ department = '', problemType = '' }) {
  const deptMatch = DEPARTMENTS.find((d) => d.value === department);
  if (deptMatch && deptMatch.templateKey !== 'general') {
    return deptMatch.templateKey;
  }
  const derivedDept = getDepartment(problemType);
  const derivedMatch = DEPARTMENTS.find((d) => d.value === derivedDept);
  return derivedMatch ? derivedMatch.templateKey : 'general';
}

/**
 * Synchronously compose an up-to-date formal civic complaint letter reflecting
 * department, severity, problemType, authority jurisdiction, and location.
 */
export const buildLiveFormalLetter = ({
  userName = 'Concerned Citizen',
  locationAddress = '',
  authorityInfo = null,
  problemType = 'Civic Infrastructure Defect',
  department = 'General Municipal Department',
  severity = 'Medium',
  detectionCount = 1,
  detectedDefects = [],
}) => {
  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const resolvedProblem = (problemType || '').trim() || getDefaultProblemTypeForDepartment(department);
  const resolvedDept = (department || '').trim() || getDepartment(resolvedProblem);
  const loc = locationAddress || 'the specified civic jurisdiction';
  const cleanLoc = loc.split(',')[0].trim();

  const authTitle = authorityInfo?.authorityTitle || 'The Municipal Commissioner';
  const authBody = authorityInfo?.authorityBody || 'Municipal Corporation';
  const addr = authorityInfo?.address || {};
  const district = addr.district ? `District ${addr.district}` : '';
  const state = addr.state || '';
  const regionLine = [district, state].filter(Boolean).join(', ');

  const headerLines = [`To,`, authTitle, resolvedDept, authBody];
  if (regionLine && !authBody.toLowerCase().includes(regionLine.toLowerCase())) {
    headerLines.push(regionLine);
  }
  const header = headerLines.join(',\n');

  const sev = severity === 'High' ? 'High' : severity === 'Low' ? 'Low' : 'Medium';
  const subjectPrefix =
    sev === 'High'
      ? 'HIGH PRIORITY / EMERGENCY complaint regarding'
      : sev === 'Low'
        ? 'Civic maintenance request regarding'
        : 'Urgent complaint regarding';

  const subject = `Subject: ${subjectPrefix} ${resolvedProblem} at ${cleanLoc}`;
  const priorityLine = `Priority / Severity: ${sev}${
    sev === 'High'
      ? ' (Immediate Attention Required)'
      : sev === 'Low'
        ? ' (Routine Scheduled Maintenance)'
        : ' (Needs Prompt Attention)'
  }`;

  const actionUrgency =
    sev === 'High'
      ? 'immediately as an emergency safety measure'
      : sev === 'Low'
        ? 'during your upcoming scheduled maintenance round'
        : 'at your earliest convenience';

  const templateKey = getTemplateKey({ department: resolvedDept, problemType: resolvedProblem });
  let body = '';

  switch (templateKey) {
    case 'road':
      body =
        `I am writing to bring to your attention ${sev === 'High' ? 'severe ' : ''}road surface deterioration (${resolvedProblem}, ${
          detectionCount > 1 ? `${detectionCount} areas detected` : 'site verified'
        }) located at ${loc}.\n\n` +
        `This structural road damage poses a vehicular hazard and risk to commuters, two-wheeler riders, and pedestrians along this route.\n\n` +
        `I request the ${resolvedDept} to schedule a technical inspection and carry out quality resurfacing/repairs ${actionUrgency}.`;
      break;

    case 'garbage':
      body =
        `I am writing to submit a sanitation complaint regarding ${resolvedProblem} and uncollected solid waste located at ${loc}.\n\n` +
        `The waste accumulation causes foul odors and public hygiene risks to residents, vendors, and passersby in the surrounding area.\n\n` +
        `I request the ${resolvedDept} to dispatch a collection team to clear and sanitize the site ${actionUrgency} and prevent recurring dumping.`;
      break;

    case 'streetlight': {
      const defectNote =
        detectedDefects && detectedDefects.length > 0
          ? `Observed defects include: ${detectedDefects.join(', ')}. `
          : '';
      body =
        `I am writing to report public lighting infrastructure issues (${resolvedProblem}) located at ${loc}.\n\n` +
        `${defectNote}Inadequate illumination along this public stretch reduces nighttime visibility and creates pedestrian and traffic safety concerns.\n\n` +
        `I urge the ${resolvedDept} to inspect the pole/luminaire assembly and restore safe illumination ${actionUrgency}.`;
      break;
    }

    case 'drainage':
      body =
        `I am writing to register a complaint regarding ${resolvedProblem} and drainage/water flow disruption at ${loc}.\n\n` +
        `Waterlogging and stagnant runoff create contamination hazards and damage surrounding public pathways.\n\n` +
        `I request the ${resolvedDept} to deploy a maintenance crew to clear the line and restore proper drainage flow ${actionUrgency}.`;
      break;

    case 'parks':
      body =
        `I am writing to report an environmental/public grounds issue (${resolvedProblem}) located at ${loc}.\n\n` +
        `This condition obstructs safe public access and requires civic upkeep to keep the neighborhood safe and clean.\n\n` +
        `I request the ${resolvedDept} to inspect the location and undertake necessary clearance/maintenance ${actionUrgency}.`;
      break;

    case 'pollution':
      body =
        `I am writing to report an environmental nuisance (${resolvedProblem}) observed at ${loc}.\n\n` +
        `Continued exposure adversely affects local air/noise quality and community well-being.\n\n` +
        `I request the ${resolvedDept} to assess the site and enforce corrective civic measures ${actionUrgency}.`;
      break;

    case 'traffic':
      body =
        `I am writing to report a traffic safety issue (${resolvedProblem}) located at ${loc}.\n\n` +
        `Proper traffic control and signal visibility are essential to prevent congestion and road accidents at this corridor.\n\n` +
        `I request the ${resolvedDept} to inspect the installation and restore normal traffic operations ${actionUrgency}.`;
      break;

    default:
      body =
        `I wish to draw your attention to a verified civic infrastructure issue involving ${resolvedProblem} located at ${loc}.\n\n` +
        `This condition creates daily inconvenience for local residents and warrants corrective civic intervention.\n\n` +
        `I request the ${resolvedDept} to carry out an on-site verification and initiate remedial action ${actionUrgency}.`;
      break;
  }

  return `Date: ${today}\n\n${header}\n\n${subject}\n${priorityLine}\n\nRespected Sir/Madam,\n\n${body}\n\nThank you for your prompt consideration and public service.\n\nYours faithfully,\n${
    userName || 'Resident / Concerned Citizen'
  }\nCivic Reporter Citizen Verification`;
};

export default departmentMap;
