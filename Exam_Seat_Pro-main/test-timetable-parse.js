// Node.js test script to parse the Rajalakshmi Institute of Technology CAT-II Schedule PDF text.
// This executes the exact same regex parsing logic as the React application.

import fs from 'fs';

const DATE_PATTERN = /(\d{1,2})[\s/-]+(\d{1,2})[\s/-]+(\d{2,4})|(\d{4})[\s/-]+(\d{1,2})[\s/-]+(\d{1,2})/g;
const SESSION_PATTERN = /\b(FN|AN|Forenoon|Afternoon|Morning)\b/i;
const YEAR_PATTERN = /\b(Year|Yr|Semester|Sem)[\s]*([1-8])\b|(?:\b[1-8]\b)\s*(?:Year|Yr|Sem)/i;
const COURSE_CODE_PATTERN = /\b([A-Z]{2,4}\d{2,5}[A-Z]?)\b/;

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT', 'AI', 'DS', 'AIDS', 'AIML', 'CS', 'CCE', 'VLSI', 'CSBS', 'BT'];

const sampleTimetableText = `
RAJALAKSHMI INSTITUTE OF TECHNOLOGY - CAT-II SCHEDULE (SEM 04, 2025-2026 EVEN SEMESTER)
Date        Department  Year    Course Code Subject                                         Session

24/03/2026  CCE         Sem 4   GE23411     Environmental Science and Sustainability        AN
25/03/2026  CCE         Sem 4   EC23411     Communication Systems                           AN
26/03/2026  CCE         Sem 4   CS23411     Database Management Systems                     AN
27/03/2026  CCE         Sem 4   EC23431     Digital Signal Processing                       AN
30/03/2026  CCE         Sem 4   CS23415     Operating Systems                               AN
01/04/2026  CCE         Sem 4   AL23311     Artificial Intelligence                         AN

24/03/2026  CSE         Sem 4   CS23414     Software Development Practices                  AN
25/03/2026  CSE         Sem 4   AL23432     Machine Learning Techniques                     AN
26/03/2026  CSE         Sem 4   CS23411     Database Management Systems                     AN
27/03/2026  CSE         Sem 4   CS23413     Theory of Computation                           AN
30/03/2026  CSE         Sem 4   CS23415     Operating Systems                               AN
01/04/2026  CSE         Sem 4   CS23431     Design and Analysis of Algorithms               AN

24/03/2026  AIML        Sem 4   GE23411     Environmental Science and Sustainability        AN
25/03/2026  AIML        Sem 4   AD23411     Data Analytics                                  AN
26/03/2026  AIML        Sem 4   AL23411     Machine Learning                                AN
27/03/2026  AIML        Sem 4   AD23412     Formal Language and Automata Theory             AN
30/03/2026  AIML        Sem 4   CS23415     Operating Systems                               AN
01/04/2026  AIML        Sem 4   CS23431     Design and Analysis of Algorithms               AN

24/03/2026  ECE         Sem 4   EC23432     Networks and Security                           AN
25/03/2026  ECE         Sem 4   EC23411     Communication Systems                           AN
26/03/2026  ECE         Sem 4   EC23413     Linear Integrated Circuits                      AN
27/03/2026  ECE         Sem 4   EC23431     Digital Signal Processing                       AN
30/03/2026  ECE         Sem 4   EC23414     Electromagnetic Fields                          AN
01/04/2026  ECE         Sem 4   MA23412     Random Process and Linear Algebra               AN

24/03/2026  VLSI        Sem 4   EC23432     Networks and Security                           AN
25/03/2026  VLSI        Sem 4   EV23411     Microprocessors and Microcontrollers            AN
26/03/2026  VLSI        Sem 4   EC23413     Linear Integrated Circuits                      AN
27/03/2026  VLSI        Sem 4   EC23431     Digital Signal Processing                       AN
30/03/2026  VLSI        Sem 4   EC23414     Electromagnetic Fields                          AN
01/04/2026  VLSI        Sem 4   MA23412     Random Process and Linear Algebra               AN

24/03/2026  MECH        Sem 4   GE23412     Environmental Science for Mechanical Engineers  AN
25/03/2026  MECH        Sem 4   ME23411     Engineering Materials and Metallurgy            AN
26/03/2026  MECH        Sem 4   ME23412     Manufacturing Technology                        AN
27/03/2026  MECH        Sem 4   ME23413     Mechanics of Solids                             AN
30/03/2026  MECH        Sem 4   ME23431     Thermal Engineering                             AN
01/04/2026  MECH        Sem 4   ME23414     Theory of Machines                              AN

24/03/2026  AIDS        Sem 4   GE23411     Environmental Science and Sustainability        AN
25/03/2026  AIDS        Sem 4   AD23411     Data Analytics                                  AN
26/03/2026  AIDS        Sem 4   AL23411     Machine Learning                                AN
27/03/2026  AIDS        Sem 4   MA23411     Probability and Statistics                      AN
30/03/2026  AIDS        Sem 4   CS23415     Operating Systems                               AN
01/04/2026  AIDS        Sem 4   CS23431     Design and Analysis of Algorithms               AN

24/03/2026  CSBS        Sem 4   GE23411     Environmental Science and Sustainability        AN
25/03/2026  CSBS        Sem 4   CB23411     Introduction to Business Systems                AN
26/03/2026  CSBS        Sem 4   CS23411     Database Management Systems                     AN
27/03/2026  CSBS        Sem 4   MA23411     Probability and Statistics                      AN
30/03/2026  CSBS        Sem 4   CS23415     Operating Systems                               AN
01/04/2026  CSBS        Sem 4   AL23431     Artificial Intelligence and Machine Learning    AN

24/03/2026  BT          Sem 4   BT23415     Industrial Enzymology                           AN
25/03/2026  BT          Sem 4   BT23416     Molecular Biology                               AN
26/03/2026  BT          Sem 4   BT23412     Fluid Flow and Heat Transfer Operations         AN
27/03/2026  BT          Sem 4   BT23413     Analytical Techniques in Biotechnology          AN
30/03/2026  BT          Sem 4   BT23411     Biochemical Thermodynamics                      AN
01/04/2026  BT          Sem 4   BT23414     Basic Industrial Biotechnology                  AN
`;

function looksLikeHeader(line) {
  const lower = line.toLowerCase();
  return (lower.includes('date') || lower.includes('subject') || 
          lower.includes('department') || lower.includes('session') ||
          lower.includes('time') || lower.includes('course code')) 
          && (line.length < 150);
}

function parseDateString(dateStr) {
  const parts = dateStr.split(/[\s/-]+/);
  if (parts.length === 3) {
    let day = parts[0];
    let month = parts[1];
    let year = parts[2];
    if (day.length === 4) {
      year = parts[0];
      month = parts[1];
      day = parts[2];
    }
    day = day.padStart(2, '0');
    month = month.padStart(2, '0');
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }
  return dateStr;
}

function parseLine(line, dateStr) {
  let department = 'UNKNOWN';
  let year = 1;
  let courseCode = 'UNKNOWN';
  let subject = 'UNKNOWN';
  let session = 'AN'; // Default to AN as seen in the schedule
  
  const codeMatch = line.match(COURSE_CODE_PATTERN);
  if (codeMatch) {
    courseCode = codeMatch[1];
  }
  
  const yearMatch = line.match(YEAR_PATTERN);
  if (yearMatch) {
    const digits = yearMatch[0].match(/[1-8]/);
    if (digits) {
      const val = parseInt(digits[0]);
      if (yearMatch[0].toLowerCase().includes('sem')) {
        year = Math.floor((val + 1) / 2);
      } else {
        year = val;
      }
    }
  }
  
  const sessionMatch = line.match(SESSION_PATTERN);
  if (sessionMatch) {
    const s = sessionMatch[1].toUpperCase();
    session = s.startsWith('F') || s.startsWith('M') ? 'FN' : 'AN';
  }
  
  for (const dept of DEPARTMENTS) {
    const regex = new RegExp(`\\b${dept}\\b`, 'i');
    if (line.match(regex)) {
      department = dept;
      break;
    }
  }
  
  if (courseCode !== 'UNKNOWN' && line.includes(courseCode)) {
    const parts = line.split(courseCode);
    if (parts.length > 1 && parts[1].trim()) {
      subject = parts[1].replace(/[^a-zA-Z0-9\s-]/g, '').trim();
      subject = subject.replace(/\b(AN|FN|Forenoon|Afternoon)\b/gi, '').trim();
      if (subject.length > 80) subject = subject.substring(0, 80);
    }
  }
  
  return {
    dateStr,
    parsedDate: parseDateString(dateStr),
    department,
    semester: yearMatch ? yearMatch[0] : 'UNKNOWN',
    academicYear: year,
    courseCode,
    subject,
    session
  };
}

function runParse() {
  const lines = sampleTimetableText.split(/\r?\n/);
  const results = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || looksLikeHeader(trimmed)) continue;
    
    DATE_PATTERN.lastIndex = 0;
    const dateMatch = DATE_PATTERN.exec(trimmed);
    
    if (dateMatch) {
      const dateStr = dateMatch[0];
      const cleanLine = trimmed.replace(dateStr, '').trim();
      const entry = parseLine(cleanLine, dateStr);
      results.push(entry);
    }
  }
  
  console.log(`Successfully parsed ${results.length} exam entries!`);
  fs.writeFileSync('parsed-timetable-output.json', JSON.stringify(results, null, 2));
  console.log('Saved output to: parsed-timetable-output.json');
}

runParse();
