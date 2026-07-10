// Frontend helper to parse raw text (from Tesseract OCR or PDF extract) into Timetable entries

const DATE_PATTERN = /(\d{1,2})[\s/-]+(\d{1,2})[\s/-]+(\d{2,4})|(\d{4})[\s/-]+(\d{1,2})[\s/-]+(\d{1,2})/g;
const SESSION_PATTERN = /\b(FN|AN|Forenoon|Afternoon|Morning)\b/i;
const YEAR_PATTERN = /\b(Year|Yr|Semester|Sem)[\s]*([1-8])\b|(?:\b[1-8]\b)\s*(?:Year|Yr|Sem)/i;
const COURSE_CODE_PATTERN = /\b([A-Z]{2,4}\d{2,5}[A-Z]?)\b/;

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT', 'AI', 'DS', 'AIDS', 'AIML', 'CS', 'CCE', 'VLSI', 'CSBS', 'BT'];

export function parseRawTextToEntries(text) {
  if (!text) return [];
  
  const lines = text.split(/\r?\n/);
  const entries = [];
  let currentContext = '';
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    
    // Check if line looks like header
    if (looksLikeHeader(trimmed)) {
      currentContext = trimmed;
      continue;
    }
    
    // Try to find a date
    DATE_PATTERN.lastIndex = 0;
    const dateMatch = DATE_PATTERN.exec(trimmed);
    
    if (dateMatch) {
      const dateStr = dateMatch[0];
      const cleanLine = trimmed.replace(dateStr, '').trim();
      
      const entry = parseLine(cleanLine, dateStr, currentContext);
      if (entry) {
        entries.add;
        entries.push(entry);
      }
    }
  }
  
  // Deduplicate
  const seen = new Set();
  return entries.filter(entry => {
    const key = `${entry.department}-${entry.year}-${entry.courseCode}-${entry.examDate}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function looksLikeHeader(line) {
  const lower = line.toLowerCase();
  return (lower.includes('date') || lower.includes('subject') || 
          lower.includes('department') || lower.includes('session') ||
          lower.includes('time') || lower.includes('course code')) 
          && (line.length < 150);
}

function parseLine(line, dateStr, context) {
  let department = 'UNKNOWN';
  let year = 1;
  let courseCode = 'UNKNOWN';
  let subject = 'UNKNOWN';
  let session = 'FN';
  
  const confidences = {};
  
  // 1. Detect Course Code
  const codeMatch = line.match(COURSE_CODE_PATTERN);
  if (codeMatch) {
    courseCode = codeMatch[1];
    confidences.courseCode = 0.9;
  }
  
  // 2. Detect Year
  const yearMatch = line.match(YEAR_PATTERN);
  if (yearMatch) {
    const digits = yearMatch[0].match(/[1-8]/);
    if (digits) {
      const val = parseInt(digits[0]);
      if (yearMatch[0].toLowerCase().includes('sem') || yearMatch[0].toLowerCase().includes('semester')) {
        year = Math.floor((val + 1) / 2);
      } else {
        year = val;
      }
      confidences.year = 0.85;
    }
  }
  
  // 3. Detect Session
  const sessionMatch = line.match(SESSION_PATTERN);
  if (sessionMatch) {
    const s = sessionMatch[1].toUpperCase();
    session = s.startsWith('F') || s.startsWith('M') ? 'FN' : 'AN';
    confidences.session = 0.95;
  }
  
  // 4. Detect Department
  for (const dept of DEPARTMENTS) {
    const regex = new RegExp(`\\b${dept}\\b`, 'i');
    if (line.match(regex)) {
      department = dept;
      confidences.department = 0.9;
      break;
    }
  }
  
  // 5. Detect Subject Title
  if (courseCode !== 'UNKNOWN' && line.includes(courseCode)) {
    const parts = line.split(courseCode);
    if (parts.length > 1 && parts[1].trim()) {
      subject = parts[1].replace(/[^a-zA-Z0-9\s-]/g, '').trim();
      if (subject.length > 50) subject = subject.substring(0, 50);
      confidences.subject = 0.8;
    }
  }
  
  // Parse date to YYYY-MM-DD
  const formattedDate = parseDateString(dateStr);
  
  const avgConfidence = Object.values(confidences).length > 0
    ? Object.values(confidences).reduce((a, b) => a + b, 0) / Object.values(confidences).length
    : 0.5;
    
  return {
    id: `ocr-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    department,
    year,
    courseCode,
    subject,
    examDate: formattedDate,
    session,
    confidenceScore: avgConfidence,
    fieldConfidences: confidences,
    requiresReview: avgConfidence < 0.8 || department === 'UNKNOWN' || courseCode === 'UNKNOWN'
  };
}

function parseDateString(dateStr) {
  // Try to parse dd/mm/yyyy or yyyy-mm-dd
  const parts = dateStr.split(/[\s/-]+/);
  if (parts.length === 3) {
    let day, month, year;
    if (parts[0].length === 4) {
      // yyyy-mm-dd
      year = parts[0];
      month = parts[1];
      day = parts[2];
    } else {
      // dd-mm-yyyy or mm-dd-yyyy (assume dd-mm-yyyy)
      day = parts[0];
      month = parts[1];
      year = parts[2];
    }
    
    // Normalize to 2 digits
    day = day.padStart(2, '0');
    month = month.padStart(2, '0');
    if (year.length === 2) year = '20' + year;
    
    return `${year}-${month}-${day}`;
  }
  
  // Return next month if parse fails
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().split('T')[0];
}
