import { useState } from 'react'
import { useAdmin } from '../../context/AdminContext'
import { MODES } from '../../utils/seatingEngine'

const ALGORITHMS = [
  {
    id: 'standard',
    name: 'Standard',
    icon: '📋',
    desc: 'Department grouping with round-robin interleaving. Best for smaller groups. Ensures no same department sits adjacent.',
    badge: null,
  },
  {
    id: 'marks',
    name: 'Marks Based',
    icon: '📊',
    desc: 'Requires previous exam marks. High-mark and low-mark students are interleaved — reducing malpractice risk between similar-ability neighbours.',
    badge: 'Requires Marks',
    requiresMarks: true,
  },
  {
    id: 'random',
    name: 'Random',
    icon: '🎲',
    desc: 'Multi-pass shuffle using course-code interleaving + dept round-robin. Complex enough that no pattern can be anticipated. Satisfies no same-dept bench/adjacent/diagonal constraint.',
    badge: 'Anti-Pattern',
  },
  {
    id: 'optimized',
    name: 'Optimized (AI)',
    icon: '🧠',
    desc: 'Most powerful method. Combines Standard + Marks + Random + dept-wise grouping + course-code segregation + intensive hill-climbing swap optimization. Minimizes all conflict types including diagonal. Lowest malpractice risk.',
    badge: 'Recommended',
    highlight: true,
  },
]

export default function ConfigPage() {
  const { config, updateConfig, students, timetable } = useAdmin()
  const [showMarksWarning, setShowMarksWarning] = useState(false)

  function handleAlgorithmSelect(algo) {
    if (algo.requiresMarks) {
      const hasMarks = students.some(s => s.marks && s.marks > 0)
      if (!hasMarks) { setShowMarksWarning(true); return; }
    }
    setShowMarksWarning(false)
    updateConfig({ algorithm: algo.id })
  }

  return (
    <div className="space-y-8">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-white/50 text-sm">Students Ready</p>
          <p className="text-2xl font-bold text-white">{students.length}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-white/50 text-sm">Timetable Entries</p>
          <p className="text-2xl font-bold text-white">{timetable.length}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-white/50 text-sm">Current Config</p>
          <p className="text-lg font-bold text-primary-400">
            {config.mode === MODES.SEMESTER ? 'Semester' : 'Internal'} · {config.session}
          </p>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Exam Mode</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { id: MODES.SEMESTER, label: 'Semester Mode', icon: '🎓', desc: '1 student per bench · High spacing · 28 seats/hall' },
            { id: MODES.INTERNAL, label: 'Internal Mode', icon: '🧪', desc: '2 students per bench · Subject pairs · 64 seats/hall' },
          ].map(m => (
            <button key={m.id} onClick={() => updateConfig({ mode: m.id })}
              className={`flex items-center gap-4 p-5 rounded-xl border transition-all ${config.mode === m.id ? 'bg-primary-500/20 border-primary-500 shadow-[0_0_20px_rgba(99,102,241,0.3)]' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}>
              <span className="text-3xl">{m.icon}</span>
              <div className="text-left">
                <p className="font-bold text-lg">{m.label}</p>
                <p className="text-sm text-white/40">{m.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Session Selection */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Session</h3>
        <div className="flex gap-4">
          {['FN', 'AN'].map(session => (
            <button key={session} onClick={() => updateConfig({ session })}
              className={`flex-1 max-w-xs p-4 rounded-xl border transition-all ${config.session === session ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-white/5 border-white/10 hover:bg-white/10 text-white/60'}`}>
              <span className="text-2xl mr-3">{session === 'FN' ? '🌅' : '🌆'}</span>
              <span className="font-bold">{session === 'FN' ? 'Forenoon (FN)' : 'Afternoon (AN)'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Algorithm Selection */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Seating Algorithm</h3>

        {showMarksWarning && (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-sm flex items-start gap-3">
            <span className="text-xl">⚠️</span>
            <div>
              <p className="font-bold">Marks Data Required</p>
              <p className="text-white/50 mt-1">No student has marks data. Please add marks in the Student Database page before using this algorithm. You can still use it — results will fall back to Standard behaviour.</p>
              <button className="mt-2 text-xs underline text-amber-400" onClick={() => { setShowMarksWarning(false); updateConfig({ algorithm: 'marks' }); }}>
                Use anyway
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ALGORITHMS.map(algo => (
            <button key={algo.id} onClick={() => handleAlgorithmSelect(algo)}
              className={`p-5 rounded-xl border text-left transition-all relative overflow-hidden group ${config.algorithm === algo.id
                ? algo.highlight ? 'bg-gradient-to-br from-primary-500/20 to-purple-500/10 border-primary-500/60 ring-1 ring-primary-500/50'
                  : 'bg-primary-500/10 border-primary-500/50 ring-1 ring-primary-500/50'
                : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/[0.07]'}`}>
              {algo.highlight && config.algorithm !== algo.id && (
                <div className="absolute top-3 right-3 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-primary-500/20 text-primary-400 rounded-full border border-primary-500/30">
                  Recommended
                </div>
              )}
              {algo.badge && algo.badge !== 'Recommended' && (
                <div className={`absolute top-3 right-3 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  algo.badge === 'Requires Marks' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                }`}>{algo.badge}</div>
              )}
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">{algo.icon}</span>
                <span className="font-bold text-lg">{algo.name}</span>
                {config.algorithm === algo.id && (
                  <div className="ml-auto"><div className="w-2.5 h-2.5 bg-primary-400 rounded-full animate-pulse" /></div>
                )}
              </div>
              <p className="text-sm text-white/40 leading-relaxed">{algo.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-6">
        <h4 className="font-bold mb-4">Current Configuration</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><span className="text-white/40 block">Mode</span><span className="font-medium">{config.mode === MODES.SEMESTER ? 'Semester' : 'Internal'}</span></div>
          <div><span className="text-white/40 block">Session</span><span className="font-medium">{config.session}</span></div>
          <div><span className="text-white/40 block">Algorithm</span><span className="font-medium">{ALGORITHMS.find(a => a.id === config.algorithm)?.name || config.algorithm}</span></div>
          <div><span className="text-white/40 block">Seats/Hall</span><span className="font-medium">{config.mode === MODES.SEMESTER ? '28' : '64'}</span></div>
        </div>
        <p className="text-xs text-white/30 mt-4">Seating will regenerate when you proceed to the Allocation page.</p>
      </div>
    </div>
  )
}
