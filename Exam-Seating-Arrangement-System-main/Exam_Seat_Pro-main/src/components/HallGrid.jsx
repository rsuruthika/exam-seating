import React, { useMemo } from 'react';
import { calculateConflicts, getGridConfig, MODES } from '../utils/seatingEngine';
import { useAdmin } from '../context/AdminContext';

const PALETTE = [
  { bg: 'bg-indigo-500/10', border: 'border-indigo-500/30', text: 'text-indigo-300', ring: 'ring-indigo-500' },
  { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-300', ring: 'ring-emerald-500' },
  { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-300', ring: 'ring-amber-500' },
  { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-300', ring: 'ring-rose-500' },
  { bg: 'bg-violet-500/10', border: 'border-violet-500/30', text: 'text-violet-300', ring: 'ring-violet-500' },
  { bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', text: 'text-cyan-300', ring: 'ring-cyan-500' },
];

const COLOR_CACHE = {};
function getDeptColor(dept) {
  if (!COLOR_CACHE[dept]) {
    COLOR_CACHE[dept] = PALETTE[Object.keys(COLOR_CACHE).length % PALETTE.length];
  }
  return COLOR_CACHE[dept];
}

export default function HallGrid({ grid, hallIndex, examMode, searchTerm, highlightConflicts }) {
  const { swapSeats } = useAdmin();
  const config = getGridConfig(examMode);
  const conflicts = useMemo(() => calculateConflicts(grid, examMode), [grid, examMode]);
  const conflictSeats = useMemo(
    () => new Set(conflicts.flatMap(c => [`${c.student1.row}-${c.student1.col}`, `${c.student2.row}-${c.student2.col}`])),
    [conflicts]
  );

  // ----- Drag‑and‑Drop helpers -----
  const handleDragStart = (e, r, c) => {
    const payload = JSON.stringify({ hallIndex, row: r, col: c });
    e.dataTransfer.setData('application/json', payload);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e, r, c) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('application/json');
    if (!data) return;
    const source = JSON.parse(data);
    const target = { hallIndex, row: r, col: c };
    swapSeats(source, target);
  };

  const handleDragOver = e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  return (
    <div className="glass-card p-6 border-white/5 animate-in">
      {/* Hall Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center font-black text-white text-lg shadow-glow">
            {hallIndex + 1}
          </div>
          <div>
            <h3 className="text-lg font-bold">Hall {hallIndex + 1}</h3>
            <p className="text-xs text-white/30 uppercase tracking-widest font-semibold">
              {grid.flat().filter(Boolean).length} Students Seated
            </p>
          </div>
        </div>
        {conflicts.length > 0 && highlightConflicts && (
          <div className="badge bg-red-500/20 text-red-400 border-red-500/30 px-3 py-1 animate-pulse">
            {conflicts.length} Conflicts
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="space-y-2">
        {Array.from({ length: config.ROWS }, (_, r) => (
          <div key={r} className="flex gap-2">
            <div className="w-6 flex items-center justify-center text-[10px] font-mono text-white/20">R{r + 1}</div>
            <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${config.COLS}, 1fr)` }}>
              {Array.from({ length: config.COLS }, (_, c) => {
                const student = grid[r][c];
                const isConflict = highlightConflicts && conflictSeats.has(`${r + 1}-${c + 1}`);
                const isMatch = searchTerm && student && (student.name.toLowerCase().includes(searchTerm.toLowerCase()) || student.regNo.toLowerCase().includes(searchTerm.toLowerCase()));
                const color = student ? getDeptColor(student.dept) : null;
                const draggable = !!student;
                const isInternal = examMode === MODES.INTERNAL;
                const isBenchStart = isInternal && c % 2 === 0;
                const isBenchEnd = isInternal && c % 2 !== 0;

                return (
                  <div
                    key={c}
                    style={{ minWidth: isInternal ? '80px' : '100px' }}
                    draggable={draggable}
                    onDragStart={draggable ? e => handleDragStart(e, r, c) : undefined}
                    onDrop={e => handleDrop(e, r, c)}
                    onDragOver={handleDragOver}
                    className={`relative rounded-xl border transition-all duration-300 flex flex-col items-center justify-center py-2 px-1 group cursor-${draggable ? 'move' : 'default'}
                      ${isInternal ? (isBenchStart ? 'rounded-r-none border-r-0' : 'rounded-l-none') : ''}
                      ${isInternal && isBenchEnd && c < config.COLS - 1 ? 'mr-6' : ''}
                      ${student ? `${color.bg} ${color.border} ${isConflict ? 'ring-2 ring-red-500 border-red-600 scale-[1.02] z-10' : ''} ${isMatch ? 'ring-4 ring-yellow-400 border-yellow-500 scale-105 z-20 shadow-lg' : ''}` : 'bg-white/[0.02] border-white/5 opacity-40'}
                    `}
                  >
                    {student ? (
                      <>
                        <div className="flex flex-col items-center -space-y-0.5">
                          <span className={`text-[8px] font-black uppercase opacity-40 ${color.text}`}>Seat {student.seat}</span>
                          <span className={`text-[11px] font-bold truncate max-w-[70px] text-center ${color.text}`}>{student.name.split(' ')[0]}</span>
                          <span className="text-[9px] font-mono opacity-40 tracking-tighter">{student.dept}</span>
                        </div>
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-50">
                          <div className="bg-surface-800 border border-white/20 rounded-xl px-4 py-3 text-xs shadow-2xl whitespace-nowrap">
                            <p className="font-black text-white">{student.name}</p>
                            <p className="text-white/50">{student.regNo} • {student.dept} • Year {student.year}</p>
                            <p className="text-[10px] text-primary-400 mt-1 font-mono uppercase">Grid Row {student.row} Col {student.col}</p>
                          </div>
                        </div>
                      </>
                    ) : (
                      <span className="text-white/10 font-bold text-xs">∅</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-8 flex flex-wrap gap-2 pt-6 border-t border-white/5">
        {[...new Set(grid.flat().filter(Boolean).map(s => s.dept))].map(dept => {
          const c = getDeptColor(dept);
          return (
            <div key={dept} className="flex items-center gap-2 px-2 py-1 bg-white/5 rounded-lg border border-white/5">
              <div className={`w-2 h-2 rounded-full ${c.bg} border ${c.border}`} />
              <span className="text-[10px] font-bold text-white/40">{dept}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
