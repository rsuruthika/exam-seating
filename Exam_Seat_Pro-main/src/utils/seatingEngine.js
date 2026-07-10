// ─── seatingEngine.js ─── Restructured with 4 algorithms (no checkerboard) ───

export const MODES = {
  SEMESTER: 'semester',
  INTERNAL: 'internal'
};

const CONFIG = {
  [MODES.SEMESTER]: { ROWS: 8, COLS: 4, SEATS_PER_HALL: 28, STRATEGIC_GAPS: 4 },
  [MODES.INTERNAL]: { ROWS: 8, COLS: 8, SEATS_PER_HALL: 64, STRATEGIC_GAPS: 4 }
};

export function getGridConfig(mode) {
  return CONFIG[mode] || CONFIG[MODES.SEMESTER];
}

function getBaseDept(dept) {
  if (!dept) return 'Unknown';
  return dept.split(/[\s\-\(]/)[0].toUpperCase().trim();
}

function getUniqueClass(student) {
  return `${getBaseDept(student.dept)}-Y${student.year}`;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getSeat(grid, row, col) {
  if (!grid || !Array.isArray(grid)) return null;
  if (row < 0 || row >= grid.length) return null;
  if (!grid[row] || !Array.isArray(grid[row])) return null;
  if (col < 0 || col >= grid[row].length) return null;
  return grid[row][col];
}

function getAdjacentPositions(row, col, rows, cols) {
  const adj = [];
  if (row > 0) adj.push({ row: row - 1, col });
  if (row < rows - 1) adj.push({ row: row + 1, col });
  if (col > 0) adj.push({ row, col: col - 1 });
  if (col < cols - 1) adj.push({ row, col: col + 1 });
  // Diagonals
  if (row > 0 && col > 0) adj.push({ row: row - 1, col: col - 1 });
  if (row > 0 && col < cols - 1) adj.push({ row: row - 1, col: col + 1 });
  if (row < rows - 1 && col > 0) adj.push({ row: row + 1, col: col - 1 });
  if (row < rows - 1 && col < cols - 1) adj.push({ row: row + 1, col: col + 1 });
  return adj;
}

function snakeOrder(rows, cols) {
  const order = [];
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < cols; c++) order.push({ row: r, col: c });
    } else {
      for (let c = cols - 1; c >= 0; c--) order.push({ row: r, col: c });
    }
  }
  return order;
}

// ─── Conflict Calculation ─── FIXED: Only direct neighbors, no diagonals ───
export function calculateConflicts(grid, mode = MODES.SEMESTER) {
  if (!grid || !Array.isArray(grid) || grid.length === 0) return [];
  const config = getGridConfig(mode);
  const conflicts = [];
  const processedKeys = new Set();

  for (let r = 0; r < config.ROWS; r++) {
    for (let c = 0; c < config.COLS; c++) {
      const student = getSeat(grid, r, c);
      if (!student) continue;
      const studentDept = getBaseDept(student.dept);
      const studentCourse = student.courseCode || student.subject || '';

      // Only check direct neighbors (right + bottom) — diagonals removed
      const checkPositions = [
        { row: r, col: c + 1 },   // right
        { row: r + 1, col: c },   // bottom
      ];

      checkPositions.forEach(({ row: ar, col: ac }) => {
        if (ar < 0 || ar >= config.ROWS || ac < 0 || ac >= config.COLS) return;
        const neighbor = getSeat(grid, ar, ac);
        if (!neighbor) return;
        const neighborDept = getBaseDept(neighbor.dept);
        const neighborCourse = neighbor.courseCode || neighbor.subject || '';
        let score = 0, type = '';
        if (studentCourse && neighborCourse && studentCourse === neighborCourse) {
          score = 20;
          type = 'same-course-adjacent';
        } else if (studentDept === neighborDept) {
          score = 8;
          type = 'same-dept-adjacent';
        }
        if (score > 0) {
          const key = `${student.id || student.regNo}-${neighbor.id || neighbor.regNo}`;
          if (!processedKeys.has(key)) {
            processedKeys.add(key);
            conflicts.push({ key, student1: student, student2: neighbor, score, type });
          }
        }
      });

      // Bench checks for internal mode
      if (mode === MODES.INTERNAL && c % 2 === 0) {
        const mate = getSeat(grid, r, c + 1);
        if (mate) {
          const mateDept = getBaseDept(mate.dept);
          const mateCourse = mate.courseCode || mate.subject || '';
          let score = 0, type = '';
          if (studentCourse && mateCourse && studentCourse === mateCourse) {
            score = 25;
            type = 'same-course-bench';
          } else if (studentDept === mateDept) {
            score = 15;
            type = 'same-dept-bench';
          }
          if (score > 0) {
            const key = `${student.id || student.regNo}-${mate.id || mate.regNo}`;
            if (!processedKeys.has(key)) {
              processedKeys.add(key);
              conflicts.push({ key, student1: student, student2: mate, score, type });
            }
          }
        }
      }
    }
  }
  return conflicts.sort((a, b) => b.score - a.score);
}

// FIXED: Normalize SQI by total students, not raw penalty
export function calculateSQI(conflicts, totalStudents) {
  const totalPenalty = conflicts.reduce((sum, c) => sum + c.score, 0);
  const count = totalStudents || Math.max(conflicts.length * 2, 1);
  const maxPossible = Math.max(count * 40, 1);
  const sqi = Math.max(0, Math.min(100, Math.round(100 * (1 - totalPenalty / maxPossible))));
  let rating = 'Poor';
  if (sqi >= 90) rating = 'Excellent';
  else if (sqi >= 70) rating = 'Good';
  else if (sqi >= 50) rating = 'Fair';
  return { sqi, rating, totalPenalty };
}

function scoreGrid(grid, mode) {
  return calculateConflicts(grid, mode).reduce((sum, c) => sum + c.score, 0);
}

export function countConflicts(grid, mode) { return calculateConflicts(grid, mode).length; }
export function countAllConflicts(halls, mode) {
  if (!halls || !Array.isArray(halls)) return 0;
  return halls.reduce((acc, g) => acc + countConflicts(g, mode), 0);
}

// ─── Grouping helpers ───
function groupByDept(students) {
  const groups = {};
  students.forEach(s => { const key = getUniqueClass(s); if (!groups[key]) groups[key] = []; groups[key].push(s); });
  return groups;
}
function groupByCourse(students) {
  const groups = {};
  students.forEach(s => { const key = s.courseCode || getUniqueClass(s); if (!groups[key]) groups[key] = []; groups[key].push(s); });
  return groups;
}

// Round-robin interleave ensuring no same dept-year consecutive
function roundRobinInterleave(deptGroups) {
  const depts = Object.keys(deptGroups);
  const queues = depts.map(d => [...deptGroups[d]]);
  const result = [];
  const total = queues.reduce((s, q) => s + q.length, 0);
  let lastClass = null;
  while (result.length < total) {
    let bestIdx = -1, maxLen = -1;
    for (let i = 0; i < depts.length; i++) {
      if (queues[i].length > 0 && depts[i] !== lastClass && queues[i].length > maxLen) {
        maxLen = queues[i].length; bestIdx = i;
      }
    }
    if (bestIdx === -1) {
      for (let i = 0; i < depts.length; i++) { if (queues[i].length > 0) { bestIdx = i; break; } }
    }
    if (bestIdx === -1) break;
    result.push(queues[bestIdx].shift());
    lastClass = depts[bestIdx];
  }
  return result;
}

// FIXED: Only check 4 direct neighbors, not 8 diagonal neighbors
function hasConflict(grid, r, c, student, mode) {
  const config = getGridConfig(mode);
  const studentDept = getBaseDept(student.dept);
  const studentCourse = student.courseCode || student.subject || '';
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // Up, Down, Left, Right only
  for (const [dr, dc] of dirs) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= config.ROWS || nc < 0 || nc >= config.COLS) continue;
    const neighbor = getSeat(grid, nr, nc);
    if (!neighbor) continue;
    const neighborDept = getBaseDept(neighbor.dept);
    const neighborCourse = neighbor.courseCode || neighbor.subject || '';
    if (studentDept === neighborDept) return true;
    if (studentCourse && neighborCourse && studentCourse === neighborCourse) return true;
  }
  if (mode === MODES.INTERNAL) {
    const mateCol = c % 2 === 0 ? c + 1 : c - 1;
    const mate = getSeat(grid, r, mateCol);
    if (mate) {
      const mateDept = getBaseDept(mate.dept);
      const mateCourse = mate.courseCode || mate.subject || '';
      if (studentDept === mateDept) return true;
      if (studentCourse && mateCourse && studentCourse === mateCourse) return true;
    }
  }
  return false;
}

// FIXED: Column-stripe placement — fills by column so round-robin dept interleaving
// actually results in alternating dept columns (not rows of same-dept)
function assignToGrid(students, hallIndex, mode) {
  const config = getGridConfig(mode);
  const grid = Array.from({ length: config.ROWS }, () => Array(config.COLS).fill(null));
  // Column-first order: col0 rows 0-7, col1 rows 0-7, ...
  const order = [];
  for (let c = 0; c < config.COLS; c++)
    for (let r = 0; r < config.ROWS; r++)
      order.push({ row: r, col: c });
  const unassigned = [...students];
  for (let i = 0; i < order.length && unassigned.length > 0; i++) {
    const { row, col } = order[i];
    let bestIdx = -1;
    for (let j = 0; j < unassigned.length; j++) {
      if (!hasConflict(grid, row, col, unassigned[j], mode)) { bestIdx = j; break; }
    }
    const student = unassigned.splice(bestIdx === -1 ? 0 : bestIdx, 1)[0];
    grid[row][col] = { ...student, hall: hallIndex + 1, seat: i + 1, row: row + 1, col: col + 1 };
  }
  return grid;
}

// ─── Algorithm 1: Standard ─── dept grouping + round-robin
export function standardSeating(students, mode = MODES.SEMESTER) {
  const config = getGridConfig(mode);
  const deptGroups = groupByDept(students);
  const interleaved = roundRobinInterleave(deptGroups);
  const halls = [];
  for (let i = 0; i < interleaved.length; i += config.SEATS_PER_HALL) {
    halls.push(assignToGrid(interleaved.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  }
  return halls;
}

// ─── Algorithm 2: Marks-Based ─── asks for marks first, spreads high-risk pairs
// High-mark students distributed so adjacent students have very different scores
export function marksBasedSeating(students, mode = MODES.SEMESTER) {
  const config = getGridConfig(mode);
  // Sort descending by marks then interleave: pick highest, lowest, 2nd highest, 2nd lowest...
  const sorted = [...students].sort((a, b) => (b.marks || 0) - (a.marks || 0));
  const interleaved = [];
  let left = 0, right = sorted.length - 1;
  while (left <= right) {
    if (left === right) { interleaved.push(sorted[left++]); }
    else { interleaved.push(sorted[left++]); interleaved.push(sorted[right--]); }
  }
  // Now group by dept within each hall for minimal same-dept adjacency
  const halls = [];
  for (let i = 0; i < interleaved.length; i += config.SEATS_PER_HALL) {
    const hallStudents = interleaved.slice(i, i + config.SEATS_PER_HALL);
    const deptGroups = groupByDept(hallStudents);
    const rr = roundRobinInterleave(deptGroups);
    halls.push(assignToGrid(rr, halls.length, mode));
  }
  return halls;
}

// ─── Algorithm 3: Random ─── multi-pass shuffles with constraint satisfaction
export function randomSeating(students, mode = MODES.SEMESTER) {
  const config = getGridConfig(mode);
  // Multi-shuffle: shuffle, then sort by course-code interleaved so same-course can't bunch
  const courseGroups = groupByCourse(students);
  const courses = Object.keys(courseGroups).sort((a, b) => courseGroups[b].length - courseGroups[a].length);
  const queues = courses.map(c => shuffle([...courseGroups[c]]));
  const result = [];
  while (result.length < students.length) {
    for (const q of queues) { if (q.length > 0) result.push(q.shift()); }
  }
  // Then split by dept for final interleave
  const deptGroups = groupByDept(result);
  Object.keys(deptGroups).forEach(k => { deptGroups[k] = shuffle(deptGroups[k]); });
  const finalOrder = roundRobinInterleave(deptGroups);
  const halls = [];
  for (let i = 0; i < finalOrder.length; i += config.SEATS_PER_HALL) {
    halls.push(assignToGrid(finalOrder.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  }
  return halls;
}

// ─── Algorithm 4: Optimized (AI) ─── combines Standard + Marks + Random + dept-wise grouping + round-robin + course-code segregation
export function optimizedSeating(students, mode = MODES.SEMESTER) {
  if (!students || students.length === 0) return [];
  const config = getGridConfig(mode);

  // Phase 1: course-segregated spread across hall positions
  function spreadByCourse(arr) {
    const cg = groupByCourse(arr);
    const courses = Object.keys(cg).sort((a, b) => cg[b].length - cg[a].length);
    const queues = courses.map(c => [...cg[c]]);
    const res = [];
    while (res.length < arr.length) {
      for (const q of queues) { if (q.length > 0) res.push(q.shift()); }
    }
    return res;
  }

  const courseSpread = spreadByCourse(students);
  const deptGroups = groupByDept(courseSpread);
  const rrOrder = roundRobinInterleave(deptGroups);

  const halls = [];
  for (let i = 0; i < rrOrder.length; i += config.SEATS_PER_HALL) {
    halls.push(assignToGrid(rrOrder.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  }

  // Phase 2: intensive local swap optimization (hill-climbing)
  return halls.map((grid) => {
    if (!grid || !Array.isArray(grid)) return grid;
    let currentGrid = grid.map(row => row ? [...row] : []);
    let currentScore = scoreGrid(currentGrid, mode);
    const MAX_ITERS = 10000;
    const occupied = [];
    for (let r = 0; r < config.ROWS; r++)
      for (let c = 0; c < config.COLS; c++)
        if (getSeat(currentGrid, r, c)) occupied.push({ r, c });
    if (occupied.length < 2) return currentGrid;

    for (let iter = 0; iter < MAX_ITERS && currentScore > 0; iter++) {
      const conflicts = calculateConflicts(currentGrid, mode);
      if (conflicts.length === 0) break;
      // Target worst conflict first
      const worst = conflicts[0];
      const targetPos = occupied.find(p => currentGrid[p.r]?.[p.c]?.id === worst.student1.id);
      if (!targetPos) continue;
      let bestScore = currentScore, bestSwap = null;
      for (let k = 0; k < Math.min(occupied.length, 30); k++) {
        const candidate = occupied[Math.floor(Math.random() * occupied.length)];
        if (candidate.r === targetPos.r && candidate.c === targetPos.c) continue;
        const s1 = currentGrid[targetPos.r][targetPos.c];
        const s2 = currentGrid[candidate.r][candidate.c];
        currentGrid[targetPos.r][targetPos.c] = s2;
        currentGrid[candidate.r][candidate.c] = s1;
        const ns = scoreGrid(currentGrid, mode);
        if (ns < bestScore) { bestScore = ns; bestSwap = { ...candidate }; }
        currentGrid[targetPos.r][targetPos.c] = s1;
        currentGrid[candidate.r][candidate.c] = s2;
        if (bestScore === 0) break;
      }
      if (bestSwap && bestScore < currentScore) {
        const s1 = currentGrid[targetPos.r][targetPos.c];
        const s2 = currentGrid[bestSwap.r][bestSwap.c];
        currentGrid[targetPos.r][targetPos.c] = s2;
        currentGrid[bestSwap.r][bestSwap.c] = s1;
        if (currentGrid[targetPos.r][targetPos.c]) { currentGrid[targetPos.r][targetPos.c].row = targetPos.r + 1; currentGrid[targetPos.r][targetPos.c].col = targetPos.c + 1; }
        if (currentGrid[bestSwap.r][bestSwap.c]) { currentGrid[bestSwap.r][bestSwap.c].row = bestSwap.r + 1; currentGrid[bestSwap.r][bestSwap.c].col = bestSwap.c + 1; }
        currentScore = bestScore;
      }
    }
    return currentGrid;
  });
}

// ─── fixConflicts - targeted conflict resolution pass ───
function deepCopyGrid(grid) {
  if (!grid || !Array.isArray(grid)) return [];
  return grid.map(row => row && Array.isArray(row) ? row.map(cell => cell ? { ...cell } : null) : []);
}

export function fixConflicts(halls, mode = MODES.SEMESTER) {
  const config = getGridConfig(mode);
  return halls.map((grid) => {
    let bestGrid = deepCopyGrid(grid);
    let bestScore = scoreGrid(bestGrid, mode);
    if (bestScore === 0) return bestGrid;
    const occupied = [];
    for (let r = 0; r < config.ROWS; r++)
      for (let c = 0; c < config.COLS; c++)
        if (bestGrid[r][c]) occupied.push({ r, c });
    if (occupied.length < 2) return bestGrid;
    const MAX_ITERATIONS = 25000;
    for (let iter = 0; iter < MAX_ITERATIONS && bestScore > 0; iter++) {
      const conflicts = calculateConflicts(bestGrid, mode);
      if (conflicts.length === 0) break;
      const worstConflict = conflicts[0];
      const targetPos = occupied.find(p => bestGrid[p.r]?.[p.c]?.id === worstConflict.student1.id);
      const p1 = targetPos || occupied[Math.floor(Math.random() * occupied.length)];
      const p2 = occupied[Math.floor(Math.random() * occupied.length)];
      if (p1.r === p2.r && p1.c === p2.c) continue;
      const s1 = bestGrid[p1.r][p1.c];
      const s2 = bestGrid[p2.r][p2.c];
      bestGrid[p1.r][p1.c] = s2;
      bestGrid[p2.r][p2.c] = s1;
      const newScore = scoreGrid(bestGrid, mode);
      if (newScore < bestScore) {
        bestScore = newScore;
        if (bestGrid[p1.r][p1.c]) { bestGrid[p1.r][p1.c].row = p1.r + 1; bestGrid[p1.r][p1.c].col = p1.c + 1; }
        if (bestGrid[p2.r][p2.c]) { bestGrid[p2.r][p2.c].row = p2.r + 1; bestGrid[p2.r][p2.c].col = p2.c + 1; }
      } else {
        bestGrid[p1.r][p1.c] = s1;
        bestGrid[p2.r][p2.c] = s2;
      }
    }
    return bestGrid;
  });
}

// ─── CSV Parser ───
export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
  const rollIdx = headers.findIndex(h => h.includes('reg') || h.includes('roll') || h === 'id');
  const nameIdx = headers.findIndex(h => h.includes('name') || h.includes('student'));
  const deptIdx = headers.findIndex(h => h.includes('dept') || h.includes('branch'));
  const yearIdx = headers.findIndex(h => h === 'year' || h === 'yr');
  const snoIdx = headers.findIndex(h => h.includes('sno') || h.includes('serial'));
  const marksIdx = headers.findIndex(h => h.includes('mark') || h.includes('score'));
  return lines.slice(1).filter(l => l.trim()).map((line, i) => {
    const cols = line.split(',').map(c => c.trim());
    return {
      sno: snoIdx !== -1 ? cols[snoIdx] : String(i + 1),
      regNo: rollIdx !== -1 ? cols[rollIdx] : `R${String(i + 1).padStart(3, '0')}`,
      id: rollIdx !== -1 ? cols[rollIdx] : `R${String(i + 1).padStart(3, '0')}`,
      name: nameIdx !== -1 ? cols[nameIdx] : `Student ${i + 1}`,
      dept: deptIdx !== -1 ? cols[deptIdx] : 'Unknown',
      year: yearIdx !== -1 ? parseInt(cols[yearIdx]) || 1 : 1,
      marks: marksIdx !== -1 ? parseFloat(cols[marksIdx]) || 0 : 0,
    };
  });
}

export function generateSampleData(count = 112) {
  const depts = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT', 'AIDS'];
  return Array.from({ length: count }, (_, i) => ({
    id: `S${String(i + 1).padStart(3, '0')}`,
    regNo: `S${String(i + 1).padStart(3, '0')}`,
    name: `Student ${i + 1}`,
    dept: depts[i % depts.length],
    year: Math.floor(Math.random() * 4) + 1,
    marks: Math.floor(Math.random() * 60) + 40,
    sno: String(i + 1),
  }));
}

export function flattenHalls(halls, mode = MODES.SEMESTER) {
  if (!halls || !Array.isArray(halls)) return [];
  const config = getGridConfig(mode);
  const rows = [];
  halls.forEach((grid, hallIdx) => {
    if (!grid || !Array.isArray(grid)) return;
    for (let r = 0; r < config.ROWS; r++) {
      for (let c = 0; c < config.COLS; c++) {
        const s = getSeat(grid, r, c);
        if (s) rows.push({ hall: hallIdx + 1, seat: s.seat, row: r + 1, col: c + 1, name: s.name, dept: s.dept, year: s.year, marks: s.marks, id: s.id, regNo: s.regNo, sno: s.sno, courseCode: s.courseCode, examMode: mode });
      }
    }
  });
  return rows;
}

export function calculateHeatmap(grid) {
  if (!grid || !Array.isArray(grid)) return {};
  const deptCounts = {};
  let total = 0;
  for (let r = 0; r < grid.length; r++) {
    if (!grid[r] || !Array.isArray(grid[r])) continue;
    for (let c = 0; c < grid[r].length; c++) {
      const s = grid[r][c];
      if (s) { deptCounts[s.dept] = (deptCounts[s.dept] || 0) + 1; total++; }
    }
  }
  const heatmap = {};
  Object.keys(deptCounts).forEach(dept => {
    heatmap[dept] = { count: deptCounts[dept], percentage: total > 0 ? ((deptCounts[dept] / total) * 100).toFixed(1) : 0 };
  });
  return heatmap;
}
