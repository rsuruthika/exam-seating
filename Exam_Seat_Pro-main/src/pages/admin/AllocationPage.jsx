import { useState, useEffect, useMemo } from 'react'
import { useAdmin } from '../../context/AdminContext'
import HallGrid from '../../components/HallGrid'
import ConflictPanel from '../../components/ConflictPanel'
import { calculateConflicts, calculateSQI, countAllConflicts, MODES, flattenHalls } from '../../utils/seatingEngine'

const ALGORITHM_NAMES = {
  standard: 'Standard',
  marks: 'Marks Based',
  random: 'Random',
  optimized: 'Optimized (AI)',
}

export default function AllocationPage() {
  const {
    students, config, seating,
    generateSeating, regenerateSeating,
    isGenerating, clearSeating,
    generationProgress, optimizationStats,
  } = useAdmin()
  const [activeTab, setActiveTab] = useState('grid')
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightConflicts, setHighlightConflicts] = useState(true)

  // Auto-generate on mount if needed
  useEffect(() => {
    if (students.length > 0 && seating.length === 0 && !isGenerating) {
      generateSeating()
    }
  }, [])

  const totalConflicts = seating.length > 0 ? countAllConflicts(seating, config.mode) : 0
  const allConflicts = seating.flatMap(grid => calculateConflicts(grid, config.mode))
  const { sqi, rating } = calculateSQI(allConflicts, students.length)

  const sqiColor = sqi >= 90 ? 'text-green-400' : sqi >= 70 ? 'text-amber-400' : sqi >= 50 ? 'text-orange-400' : 'text-red-400'
  const sqiBg = sqi >= 90 ? 'bg-green-500' : sqi >= 70 ? 'bg-amber-500' : sqi >= 50 ? 'bg-orange-500' : 'bg-red-500'

  return (
    <div className="space-y-6">
      {/* Empty state */}
      {seating.length === 0 && !isGenerating && (
        <div className="text-center py-16">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-primary-500/20 flex items-center justify-center">
            <svg className="w-10 h-10 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold mb-2">Generate Seating Arrangement</h3>
          <p className="text-white/40 mb-6 max-w-md mx-auto">
            Ready to generate seating for {students.length} students using {config.mode === MODES.SEMESTER ? 'Semester' : 'Internal'} mode with <span className="text-primary-400 font-semibold">{ALGORITHM_NAMES[config.algorithm] || config.algorithm}</span> algorithm.
          </p>
          <button onClick={generateSeating} className="btn-primary px-8 py-3 text-lg">
            Generate Seating
          </button>
        </div>
      )}

      {/* Progress */}
      {isGenerating && (
        <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-6">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
            <div className="flex-1">
              <p className="text-primary-300 font-medium">Generating & optimizing seating arrangement...</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-500 transition-all duration-300" style={{ width: `${generationProgress}%` }} />
                </div>
                <span className="text-sm text-white/40 w-12">{generationProgress}%</span>
              </div>
              {optimizationStats && (
                <p className="mt-1 text-xs text-white/30">
                  Processing hall {optimizationStats.currentHall || 1} / {optimizationStats.totalHalls || '?'}
                  {optimizationStats.elapsed ? ` · ${optimizationStats.elapsed}ms` : ''}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main content after generation */}
      {seating.length > 0 && !isGenerating && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-wider">Students</p>
              <p className="text-2xl font-bold">{students.length}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-wider">Halls</p>
              <p className="text-2xl font-bold text-primary-400">{seating.length}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-wider">Conflicts</p>
              <p className={`text-2xl font-bold ${totalConflicts === 0 ? 'text-green-400' : 'text-red-400'}`}>{totalConflicts}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-white/50 text-xs uppercase tracking-wider">SQI Score</p>
              <div className="flex items-center gap-2">
                <p className={`text-2xl font-bold ${sqiColor}`}>{Math.round(sqi)}</p>
                <span className="text-xs text-white/40">{rating}</span>
              </div>
              <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
                <div className={`h-full ${sqiBg} transition-all`} style={{ width: `${sqi}%` }} />
              </div>
            </div>
          </div>

          {/* Conflict alert banner */}
          {totalConflicts > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-start gap-3">
              <span className="text-red-400 text-xl">⚠️</span>
              <div className="flex-1">
                <p className="text-red-400 font-bold">{totalConflicts} conflict{totalConflicts > 1 ? 's' : ''} detected</p>
                <p className="text-white/40 text-sm mt-0.5">
                  Click <strong className="text-white">Regenerate</strong> to resolve all conflicts automatically using maximum optimization.
                  All {students.length} students are assigned — regenerate only reshuffles positions.
                </p>
              </div>
              <button onClick={regenerateSeating} disabled={isGenerating}
                className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 rounded-lg text-sm font-bold transition-all">
                Fix Now
              </button>
            </div>
          )}

          {/* Actions Bar */}
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <button onClick={regenerateSeating} disabled={isGenerating}
                className="btn-primary flex items-center gap-2" title="Uses maximum optimization to resolve all conflicts">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Regenerate
              </button>
              <button onClick={clearSeating} className="btn-secondary text-red-400 border-red-500/20 hover:bg-red-500/10">
                Clear
              </button>
              <span className="text-xs text-white/30 hidden md:block">
                Algorithm: <span className="text-primary-400 font-medium">{ALGORITHM_NAMES[config.algorithm] || config.algorithm}</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input type="text" placeholder="Search student..." value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-primary-500" />
              {totalConflicts > 0 && (
                <button onClick={() => setHighlightConflicts(!highlightConflicts)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${highlightConflicts ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-white/10 text-white/60 border border-white/20'}`}>
                  ⚠️ {totalConflicts}
                </button>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 border-b border-white/10">
            {[['grid', '📋 Grid View'], ['conflicts', '⚠️ Conflicts'], ['heatmap', '🔥 Distribution']].map(([tab, label]) => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium transition-all ${activeTab === tab ? 'text-primary-400 border-b-2 border-primary-400' : 'text-white/40 hover:text-white/60'}`}>
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'grid' && (
            <div className="space-y-8">
              {seating.map((grid, idx) => (
                <div key={idx} className="bg-white/[0.02] border border-white/10 rounded-xl overflow-hidden">
                  <div className="bg-white/5 px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">🏛️</span>
                      <span className="font-bold">Hall {idx + 1}</span>
                      <span className="text-white/40 text-sm">{grid.flat().filter(Boolean).length} students</span>
                    </div>
                    {calculateConflicts(grid, config.mode).length > 0 && (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30">
                        {calculateConflicts(grid, config.mode).length} conflicts
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <HallGrid grid={grid} hallIndex={idx} examMode={config.mode} searchTerm={searchTerm} highlightConflicts={highlightConflicts} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {activeTab === 'conflicts' && <ConflictPanel halls={seating} mode={config.mode} />}
          {activeTab === 'heatmap' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CourseHeatmap seating={seating} mode={config.mode} />
              <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                <h4 className="text-sm font-bold text-white/60 mb-3 uppercase tracking-wider">Conflict Breakdown</h4>
                <div className="space-y-2">
                  {(() => {
                    const typeCounts = {}
                    allConflicts.forEach(c => { typeCounts[c.type] = (typeCounts[c.type] || 0) + 1 })
                    if (Object.keys(typeCounts).length === 0) return <p className="text-green-400 text-sm font-bold">✅ No conflicts — perfect seating!</p>
                    return Object.entries(typeCounts).map(([type, count]) => (
                      <div key={type} className="flex items-center justify-between text-sm">
                        <span className="text-white/40 capitalize">{type.replace(/-/g, ' ')}</span>
                        <span className="font-bold text-red-400">{count}</span>
                      </div>
                    ))
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Config info */}
          <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-4 text-center">
            <p className="text-sm text-primary-300">
              <span className="font-bold">{config.mode === MODES.SEMESTER ? 'Semester' : 'Internal'}</span> mode ·
              <span className="font-bold"> {config.session}</span> session ·
              <span className="font-bold"> {ALGORITHM_NAMES[config.algorithm]}</span> algorithm ·
              <span className="font-bold text-green-400"> {students.length}</span> students assigned across
              <span className="font-bold text-primary-400"> {seating.length}</span> halls
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function CourseHeatmap({ seating, mode }) {
  const courseData = useMemo(() => {
    const flat = flattenHalls(seating, mode)
    const counts = {}
    flat.forEach(s => { const course = s.courseCode || `${s.dept}-Y${s.year}`; counts[course] = (counts[course] || 0) + 1 })
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12)
  }, [seating, mode])
  const maxCount = Math.max(...courseData.map(([, c]) => c), 1)
  return (
    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
      <h4 className="text-sm font-bold text-white/60 mb-3 uppercase tracking-wider">Course Distribution</h4>
      <div className="space-y-2">
        {courseData.map(([course, count]) => (
          <div key={course} className="flex items-center gap-3">
            <span className="text-xs text-white/40 w-24 truncate">{course}</span>
            <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500 rounded-full" style={{ width: `${(count / maxCount) * 100}%` }} />
            </div>
            <span className="text-xs text-white/60 w-8 text-right">{count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
