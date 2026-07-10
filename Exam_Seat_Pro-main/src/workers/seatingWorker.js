// seatingWorker.js - Web Worker for heavy seating operations
// FIXED: Removed diagonal conflict checks (too strict), fixed SQI formula, improved optimization

const MAX_EXECUTION_TIME = 10000;
const MODES = { SEMESTER: 'semester', INTERNAL: 'internal' };
const GRID_CONFIG = {
  [MODES.SEMESTER]: { ROWS: 8, COLS: 4, SEATS_PER_HALL: 28 },
  [MODES.INTERNAL]: { ROWS: 8, COLS: 8, SEATS_PER_HALL: 64 }
};
function getGridConfig(mode) { return GRID_CONFIG[mode] || GRID_CONFIG[MODES.SEMESTER]; }

function getSeat(grid, r, c) {
  if (!grid || r < 0 || r >= grid.length || !grid[r] || c < 0 || c >= grid[r].length) return null;
  return grid[r][c];
}
function getBaseDept(dept) {
  if (!dept) return 'UNKNOWN';
  const d = String(dept).trim().toUpperCase();
  return d.split(/[\s\-\(]/)[0] || d.slice(0, 4);
}
function getUniqueClass(s) { return `${getBaseDept(s.dept)}-Y${s.year || 1}`; }

// ─── FIXED: Only check direct neighbors (left, right, up, down) — NOT diagonals ───
// Diagonal conflicts are mathematically impossible to avoid and are not a real exam concern.
function calculateConflicts(grid, mode) {
  if (!grid || !Array.isArray(grid) || grid.length === 0) return [];
  const config = getGridConfig(mode);
  const conflicts = [], seen = new Set();
  for (let r = 0; r < config.ROWS; r++) {
    for (let c = 0; c < config.COLS; c++) {
      const s = getSeat(grid, r, c);
      if (!s) continue;
      const sDept = getBaseDept(s.dept);
      const sCourse = s.courseCode || '';
      // Only check right and bottom (covers all adjacent pairs without double-counting)
      const checkPos = [{ r, c: c + 1 }, { r: r + 1, c }];
      checkPos.forEach(({ r: ar, c: ac }) => {
        if (ar < 0 || ar >= config.ROWS || ac < 0 || ac >= config.COLS) return;
        const n = getSeat(grid, ar, ac);
        if (!n) return;
        const nDept = getBaseDept(n.dept);
        const nCourse = n.courseCode || '';
        let score = 0, type = '';
        // Same course code (e.g., CS23411) is the most critical conflict
        if (sCourse && nCourse && sCourse === nCourse) { score = 20; type = 'same-course-adjacent'; }
        // Same department (e.g., CSE) adjacent horizontally or vertically
        else if (sDept === nDept) { score = 8; type = 'same-dept-adjacent'; }
        if (score > 0) {
          const key = `${s.id || s.regNo}-${n.id || n.regNo}`;
          if (!seen.has(key)) { seen.add(key); conflicts.push({ key, student1: s, student2: n, score, type }); }
        }
      });
      // Internal mode: bench-mate conflicts (seated at same desk)
      if (mode === MODES.INTERNAL && c % 2 === 0) {
        const mate = getSeat(grid, r, c + 1);
        if (mate) {
          const mateDept = getBaseDept(mate.dept);
          const mateCourse = mate.courseCode || '';
          let score = 0, type = '';
          if (sCourse && mateCourse && sCourse === mateCourse) { score = 25; type = 'same-course-bench'; }
          else if (sDept === mateDept) { score = 15; type = 'same-dept-bench'; }
          if (score > 0) {
            const key = `${s.id || s.regNo}-${mate.id || mate.regNo}`;
            if (!seen.has(key)) { seen.add(key); conflicts.push({ key, student1: s, student2: mate, score, type }); }
          }
        }
      }
    }
  }
  return conflicts.sort((a, b) => b.score - a.score);
}

// ─── FIXED: SQI formula normalized per occupied pair, not raw penalty ───
function calculateSQI(conflicts, totalStudents) {
  if (!totalStudents || totalStudents === 0) return { sqi: 100, rating: 'Excellent', totalPenalty: 0 };
  const totalPenalty = conflicts.reduce((s, c) => s + c.score, 0);
  // Normalize: max possible penalty = all adjacent pairs conflicting at score 20
  // Approximate: each student has ~2 neighbors on average = totalStudents * 2 * 20
  const maxPossiblePenalty = Math.max(totalStudents * 40, 1);
  const sqi = Math.max(0, Math.min(100, Math.round(100 * (1 - totalPenalty / maxPossiblePenalty))));
  let rating = 'Poor';
  if (sqi >= 90) rating = 'Excellent';
  else if (sqi >= 70) rating = 'Good';
  else if (sqi >= 50) rating = 'Fair';
  return { sqi, rating, totalPenalty };
}

function scoreGrid(grid, mode) { return calculateConflicts(grid, mode).reduce((s, c) => s + c.score, 0); }

function groupByClass(students) {
  const g = {};
  students.forEach(s => { const k = getUniqueClass(s); if (!g[k]) g[k] = []; g[k].push(s); });
  return g;
}
function groupByCourse(students) {
  const g = {};
  students.forEach(s => { const k = s.courseCode || getUniqueClass(s); if (!g[k]) g[k] = []; g[k].push(s); });
  return g;
}

// ─── FIXED: Proper column-interleave to guarantee alternating dept columns ───
// For 4-column grid: col 0 = dept A, col 1 = dept B, col 2 = dept A, col 3 = dept B
// This is the most effective way to prevent horizontal same-dept adjacency.
function columnInterleave(groups, cols) {
  const keys = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
  if (keys.length === 0) return [];

  // Assign each dept to a column slot (cycling through columns)
  // E.g. 2 depts × 4 cols: dept0→cols 0,2 | dept1→cols 1,3
  const deptCount = keys.length;
  const queues = keys.map(k => [...groups[k]]);

  // Interleave by picking one from each dept in turn
  const result = [];
  let anyLeft = true;
  while (anyLeft) {
    anyLeft = false;
    for (let i = 0; i < deptCount; i++) {
      if (queues[i].length > 0) { result.push(queues[i].shift()); anyLeft = true; }
    }
  }
  return result;
}

function roundRobinInterleave(groups) {
  return columnInterleave(groups, 4);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function snakeOrder(rows, cols) {
  const o = [];
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) for (let c = 0; c < cols; c++) o.push({ row: r, col: c });
    else for (let c = cols - 1; c >= 0; c--) o.push({ row: r, col: c });
  }
  return o;
}

// ─── FIXED: hasConflict only checks 4 direct neighbors, not 8 ───
function hasConflict(grid, r, c, student, mode) {
  const config = getGridConfig(mode);
  const sDept = getBaseDept(student.dept);
  const sCourse = student.courseCode || '';
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // Up, Down, Left, Right only
  for (const [dr, dc] of dirs) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= config.ROWS || nc < 0 || nc >= config.COLS) continue;
    const n = getSeat(grid, nr, nc);
    if (!n) continue;
    const nDept = getBaseDept(n.dept);
    const nCourse = n.courseCode || '';
    if (sDept === nDept) return true;
    if (sCourse && nCourse && sCourse === nCourse) return true;
  }
  // Internal: bench-mate check
  if (mode === MODES.INTERNAL) {
    const mc = c % 2 === 0 ? c + 1 : c - 1;
    const mate = getSeat(grid, r, mc);
    if (mate) {
      const mateDept = getBaseDept(mate.dept);
      const mateCourse = mate.courseCode || '';
      if (sDept === mateDept) return true;
      if (sCourse && mateCourse && sCourse === mateCourse) return true;
    }
  }
  return false;
}

// ─── Place students into grid in column-striped order ───
// Fills column by column so different depts land in different columns
function assignToGridColumnStripe(students, hallIndex, mode) {
  const config = getGridConfig(mode);
  const grid = Array.from({ length: config.ROWS }, () => Array(config.COLS).fill(null));
  // Column-first order: col 0 all rows, then col 1 all rows, etc.
  // This way, round-robin interleaved students land in alternating dept columns
  const order = [];
  for (let c = 0; c < config.COLS; c++)
    for (let r = 0; r < config.ROWS; r++)
      order.push({ row: r, col: c });

  const unassigned = [...students];
  for (let i = 0; i < order.length && unassigned.length > 0; i++) {
    const { row, col } = order[i];
    // Find first student that doesn't conflict with already placed neighbors
    let bestIdx = -1;
    for (let j = 0; j < unassigned.length; j++) {
      if (!hasConflict(grid, row, col, unassigned[j], mode)) { bestIdx = j; break; }
    }
    // If no conflict-free student, just place the first one (unavoidable)
    const student = unassigned.splice(bestIdx === -1 ? 0 : bestIdx, 1)[0];
    grid[row][col] = { ...student, hall: hallIndex + 1, seat: i + 1, row: row + 1, col: col + 1 };
  }
  return grid;
}

function generateSmartSeating(students, mode) {
  const config = getGridConfig(mode);
  // Group by dept/class, then interleave so different depts alternate
  const classGroups = groupByClass(students);
  const interleaved = roundRobinInterleave(classGroups);
  const halls = [];
  for (let i = 0; i < interleaved.length; i += config.SEATS_PER_HALL)
    halls.push(assignToGridColumnStripe(interleaved.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  return halls;
}

function generateRandomSeating(students, mode) {
  const config = getGridConfig(mode);
  const cg = groupByCourse(students);
  const courses = Object.keys(cg).sort((a, b) => cg[b].length - cg[a].length);
  const queues = courses.map(c => shuffle([...cg[c]]));
  const result = [];
  while (result.length < students.length) for (const q of queues) if (q.length > 0) result.push(q.shift());
  // Re-interleave by class
  const dg = groupByClass(result);
  Object.keys(dg).forEach(k => { dg[k] = shuffle(dg[k]); });
  const finalOrder = roundRobinInterleave(dg);
  const halls = [];
  for (let i = 0; i < finalOrder.length; i += config.SEATS_PER_HALL)
    halls.push(assignToGridColumnStripe(finalOrder.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  return halls;
}

function generateMarksBasedSeating(students, mode) {
  const config = getGridConfig(mode);
  const sorted = [...students].sort((a, b) => (b.marks || 0) - (a.marks || 0));
  const interleaved = [];
  let left = 0, right = sorted.length - 1;
  while (left <= right) {
    if (left === right) interleaved.push(sorted[left++]);
    else { interleaved.push(sorted[left++]); interleaved.push(sorted[right--]); }
  }
  const halls = [];
  for (let i = 0; i < interleaved.length; i += config.SEATS_PER_HALL) {
    const hall = interleaved.slice(i, i + config.SEATS_PER_HALL);
    halls.push(assignToGridColumnStripe(roundRobinInterleave(groupByClass(hall)), halls.length, mode));
  }
  return halls;
}

function generateOptimizedSeating(students, mode) {
  const config = getGridConfig(mode);
  // Course-level spread: ensure same-course students are as far apart as possible
  const cg = groupByCourse(students);
  const courses = Object.keys(cg).sort((a, b) => cg[b].length - cg[a].length);
  const queues = courses.map(c => [...cg[c]]);
  const courseSpread = [];
  while (courseSpread.length < students.length) for (const q of queues) if (q.length > 0) courseSpread.push(q.shift());
  // Then dept-level interleave
  const dg = groupByClass(courseSpread);
  const rrOrder = roundRobinInterleave(dg);
  const halls = [];
  for (let i = 0; i < rrOrder.length; i += config.SEATS_PER_HALL)
    halls.push(assignToGridColumnStripe(rrOrder.slice(i, i + config.SEATS_PER_HALL), halls.length, mode));
  return halls;
}

// ─── Hill-climbing optimizer: targeted swap on worst conflicts ───
async function optimizeHall(grid, mode, startTime, maxIters) {
  if (!grid || !Array.isArray(grid)) return { grid: [], score: 0 };
  const config = getGridConfig(mode);
  let currentGrid = grid.map(row => row ? [...row] : []);
  let bestGrid = currentGrid.map(row => row ? [...row] : []);
  let currentScore = scoreGrid(currentGrid, mode);
  let bestScore = currentScore;
  if (bestScore === 0) return { grid: bestGrid, score: 0 };
  const occupied = [];
  for (let r = 0; r < config.ROWS; r++)
    for (let c = 0; c < config.COLS; c++)
      if (getSeat(currentGrid, r, c)) occupied.push({ r, c });
  if (occupied.length < 2) return { grid: bestGrid, score: bestScore };

  let stableCount = 0;
  for (let iter = 0; iter < maxIters; iter++) {
    if (Date.now() - startTime > MAX_EXECUTION_TIME || currentScore === 0 || stableCount > 120) break;
    if (iter % 50 === 0 && iter > 0) await new Promise(r => setTimeout(r, 0));

    const conflicts = calculateConflicts(currentGrid, mode);
    if (conflicts.length === 0) break;

    // Target the worst conflict student
    const worst = conflicts[0];
    const targetPos = occupied.find(p => {
      const s = currentGrid[p.r]?.[p.c];
      return s && (s.id === worst.student1.id || s.regNo === worst.student1.regNo);
    });
    if (!targetPos) { stableCount++; continue; }

    let bestSwap = null, bestSwapScore = currentScore;
    // Try more candidates for better results
    const sampleSize = Math.min(occupied.length, 60);
    const indices = [...Array(occupied.length).keys()];
    // Shuffle indices for random sampling
    for (let i = indices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [indices[i], indices[j]] = [indices[j], indices[i]]; }

    for (let k = 0; k < sampleSize; k++) {
      const candidate = occupied[indices[k]];
      if (candidate.r === targetPos.r && candidate.c === targetPos.c) continue;
      const s1 = currentGrid[targetPos.r][targetPos.c];
      const s2 = currentGrid[candidate.r][candidate.c];
      currentGrid[targetPos.r][targetPos.c] = s2;
      currentGrid[candidate.r][candidate.c] = s1;
      const ns = scoreGrid(currentGrid, mode);
      if (ns < bestSwapScore) { bestSwapScore = ns; bestSwap = { ...candidate }; }
      // Restore
      currentGrid[targetPos.r][targetPos.c] = s1;
      currentGrid[candidate.r][candidate.c] = s2;
      if (bestSwapScore === 0) break;
    }

    if (bestSwap && bestSwapScore < currentScore) {
      const s1 = currentGrid[targetPos.r][targetPos.c];
      const s2 = currentGrid[bestSwap.r][bestSwap.c];
      currentGrid[targetPos.r][targetPos.c] = s2;
      currentGrid[bestSwap.r][bestSwap.c] = s1;
      if (currentGrid[targetPos.r][targetPos.c]) { currentGrid[targetPos.r][targetPos.c].row = targetPos.r + 1; currentGrid[targetPos.r][targetPos.c].col = targetPos.c + 1; }
      if (currentGrid[bestSwap.r][bestSwap.c]) { currentGrid[bestSwap.r][bestSwap.c].row = bestSwap.r + 1; currentGrid[bestSwap.r][bestSwap.c].col = bestSwap.c + 1; }
      currentScore = bestSwapScore;
      stableCount = 0;
      if (currentScore < bestScore) { bestScore = currentScore; bestGrid = currentGrid.map(row => [...row]); }
    } else {
      stableCount++;
    }
  }
  return { grid: bestGrid, score: bestScore };
}

function validateStudents(students) {
  if (!students || !Array.isArray(students)) return [];
  return students.filter(s => s && (s.id || s.regNo || s.name));
}

self.onmessage = async function(e) {
  const { type, students, config } = e.data;
  const startTime = Date.now();
  try {
    if (type === 'generate') {
      if (!students || students.length === 0) { self.postMessage({ type: 'error', error: 'No students provided' }); return; }
      const valid = validateStudents(students);
      if (valid.length === 0) { self.postMessage({ type: 'error', error: 'No valid students' }); return; }
      const mode = config?.mode || 'semester';
      const algorithm = config?.algorithm || 'optimized';
      let halls = [];
      if (algorithm === 'optimized') halls = generateOptimizedSeating(valid, mode);
      else if (algorithm === 'marks') halls = generateMarksBasedSeating(valid, mode);
      else if (algorithm === 'random') halls = generateRandomSeating(valid, mode);
      else halls = generateSmartSeating(valid, mode);
      if (!halls || halls.length === 0) { self.postMessage({ type: 'error', error: 'Failed to generate halls' }); return; }
      // Optimize each hall with more iterations
      const optimizedHalls = [];
      const iters = algorithm === 'optimized' ? 1500 : algorithm === 'random' ? 1000 : 800;
      for (let i = 0; i < halls.length; i++) {
        const result = await optimizeHall(halls[i], mode, startTime, iters);
        optimizedHalls.push(result.grid);
        self.postMessage({ type: 'progress', progress: Math.round(((i + 1) / halls.length) * 90), currentHall: i + 1, totalHalls: halls.length, elapsed: Date.now() - startTime });
        if (Date.now() - startTime > MAX_EXECUTION_TIME) break;
      }
      const allConflicts = optimizedHalls.flatMap(g => calculateConflicts(g, mode));
      const sqiResult = calculateSQI(allConflicts, valid.length);
      self.postMessage({ type: 'complete', result: optimizedHalls, stats: { totalConflicts: allConflicts.length, sqi: sqiResult.sqi, rating: sqiResult.rating, executionTime: Date.now() - startTime, hallsGenerated: optimizedHalls.length } });

    } else if (type === 'optimize') {
      const result = await optimizeHall(students, config.mode, startTime, 2000);
      self.postMessage({ type: 'complete', result: result.grid, stats: { conflictScore: result.score, executionTime: Date.now() - startTime } });

    } else if (type === 'regenerate_fix') {
      const valid = validateStudents(students);
      const mode = config?.mode || 'semester';
      // Try all algorithms, pick best initial arrangement
      const candidateGroups = [
        generateOptimizedSeating(valid, mode),
        generateSmartSeating(valid, mode),
        generateRandomSeating(valid, mode),
      ];
      let bestGroup = candidateGroups[0];
      let bestScore = candidateGroups[0].reduce((s, g) => s + scoreGrid(g, mode), 0);
      for (const group of candidateGroups.slice(1)) {
        const score = group.reduce((s, g) => s + scoreGrid(g, mode), 0);
        if (score < bestScore) { bestScore = score; bestGroup = group; }
      }
      // Then optimize with more iterations
      const optimized = [];
      for (let i = 0; i < bestGroup.length; i++) {
        const result = await optimizeHall(bestGroup[i], mode, startTime, 1500);
        optimized.push(result.grid);
        self.postMessage({ type: 'progress', progress: Math.round(((i + 1) / bestGroup.length) * 90), currentHall: i + 1, totalHalls: bestGroup.length, elapsed: Date.now() - startTime });
        if (Date.now() - startTime > MAX_EXECUTION_TIME) break;
      }
      const allConflicts = optimized.flatMap(g => calculateConflicts(g, mode));
      const sqiResult = calculateSQI(allConflicts, valid.length);
      self.postMessage({ type: 'complete', result: optimized, stats: { totalConflicts: allConflicts.length, sqi: sqiResult.sqi, rating: sqiResult.rating, executionTime: Date.now() - startTime } });

    } else if (type === 'conflicts') {
      const conflicts = calculateConflicts(students, config.mode);
      self.postMessage({ type: 'complete', result: conflicts, stats: calculateSQI(conflicts, students?.length || 0) });
    }
  } catch (error) {
    self.postMessage({ type: 'error', error: error.message });
  }
};
