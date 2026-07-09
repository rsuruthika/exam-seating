import { useState, useEffect } from 'react'

export default function StudentDashboard({ user, onLogout }) {
  const [allocation, setAllocation] = useState(null)
  const [timetable, setTimetable] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function loadData() {
      try {
        // Fetch seat allocation
        const allocRes = await fetch(`/api/allocations/${user.id || user.regNo}`)
        if (allocRes.ok) {
          const data = await allocRes.json()
          setAllocation(data)
        } else if (allocRes.status === 404) {
          setError('No seat allocated yet. Check back after the admin finalises seating.')
        } else {
          setError('Server error fetching allocation.')
        }

        // Fetch full timetable (all entries)
        try {
          const ttRes = await fetch('/api/timetable')
          if (ttRes.ok) {
            const ttData = await ttRes.json()
            // Filter to student's department and year
            const myDept = (user.dept || '').toUpperCase().trim()
            const myYear = parseInt(user.year) || 1
            const filtered = ttData.filter(t => {
              const tDept = (t.department || '').toUpperCase().trim()
              return tDept === myDept && t.year == myYear
            })
            setTimetable(filtered)
          }
        } catch { /* timetable optional */ }
      } catch (err) {
        setError('Connection failed. Please check if the server is running.')
      } finally {
        setIsLoading(false)
      }
    }
    loadData()
  }, [user])

  // Find next upcoming exam for this student
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcomingExams = timetable
    .filter(t => { try { return new Date(t.examDate) >= today } catch { return false } })
    .sort((a, b) => new Date(a.examDate) - new Date(b.examDate))
  const nextExam = upcomingExams[0] || null

  function formatDate(dateStr) {
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    } catch { return dateStr }
  }

  return (
    <div className="min-h-screen bg-surface-950 text-white flex flex-col">
      <header className="border-b border-white/10 bg-surface-950/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center font-bold text-white text-sm">EP</div>
            <div>
              <h1 className="font-bold text-lg leading-none">ExamSeat Pro</h1>
              <p className="text-[10px] text-white/30 uppercase tracking-widest">Student Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-white/40">Hello, <span className="text-white font-medium">{user.name}</span></span>
            <button onClick={onLogout} className="text-xs font-bold text-white/40 hover:text-red-400 transition-colors uppercase tracking-widest border border-white/10 px-3 py-1.5 rounded-lg hover:border-red-400/30">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full p-6 py-10 space-y-6">
        {isLoading ? (
          <div className="text-center py-24 space-y-4">
            <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-white/40 font-bold uppercase tracking-widest text-xs">Loading your data...</p>
          </div>
        ) : (
          <>
            {/* Student Info Banner */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center font-black text-white text-lg flex-shrink-0">
                {(user.name || 'S')[0].toUpperCase()}
              </div>
              <div>
                <p className="font-bold text-lg">{user.name}</p>
                <p className="text-white/40 text-sm">{user.id} · {user.dept} · Year {user.year}</p>
              </div>
            </div>

            {/* Seat Allocation Card */}
            {error ? (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-10 text-center space-y-4">
                <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center mx-auto">
                  <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <p className="font-bold text-lg">Seat Not Assigned Yet</p>
                <p className="text-white/40 text-sm max-w-xs mx-auto">{error}</p>
              </div>
            ) : allocation && (
              <div className="bg-gradient-to-br from-primary-500/15 to-purple-500/10 border border-primary-500/30 rounded-2xl p-6 relative overflow-hidden">
                <div className="absolute top-4 right-4 opacity-[0.04]">
                  <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"/><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm9 8a1 1 0 00-1-1H8a1 1 0 000 2h4a1 1 0 001-1zm-3-4a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd"/></svg>
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary-400 mb-3">Official Seat Allocation</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Hall No.', value: allocation.hall, icon: '🏛️' },
                    { label: 'Seat No.', value: allocation.seat, icon: '💺' },
                    { label: 'Row', value: allocation.seatRow, icon: '↕️' },
                    { label: 'Column', value: allocation.seatCol, icon: '↔️' },
                  ].map(({ label, value, icon }) => (
                    <div key={label} className="bg-white/5 rounded-xl p-4 text-center border border-white/10">
                      <p className="text-lg mb-1">{icon}</p>
                      <p className="text-[10px] font-bold text-white/30 uppercase mb-1">{label}</p>
                      <p className="text-2xl font-black text-primary-300">{value ?? '—'}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] font-mono text-white/20 mt-4 text-center uppercase tracking-widest">
                  Exam Mode: {allocation.examMode || 'Semester'} · Reg: {allocation.regNo}
                </p>
              </div>
            )}

            {/* Next Exam Card */}
            {nextExam ? (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400 mb-3">📌 Next Exam</p>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <p className="font-bold text-lg text-white">{nextExam.subject}</p>
                    <p className="text-white/50 text-sm mt-0.5">
                      <span className="font-mono text-amber-400">{nextExam.courseCode}</span> · {nextExam.department} Year {nextExam.year}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black text-amber-300">{formatDate(nextExam.examDate)}</p>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${nextExam.session === 'FN' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-purple-500/20 text-purple-400'}`}>
                      {nextExam.session === 'FN' ? '🌅 Forenoon' : '🌆 Afternoon'}
                    </span>
                  </div>
                </div>
              </div>
            ) : timetable.length > 0 ? (
              <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-4 text-center">
                <p className="text-green-400 font-bold">🎉 All exams completed!</p>
              </div>
            ) : null}

            {/* Full Timetable */}
            {timetable.length > 0 && (
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
                  <span className="text-xl">📅</span>
                  <h3 className="font-bold">Your Exam Timetable</h3>
                  <span className="text-xs text-white/30 ml-auto">{timetable.length} exams · {user.dept} Year {user.year}</span>
                </div>
                <div className="divide-y divide-white/5">
                  {timetable
                    .sort((a, b) => new Date(a.examDate) - new Date(b.examDate))
                    .map((exam, i) => {
                      const isPast = new Date(exam.examDate) < today
                      const isNext = nextExam && exam.courseCode === nextExam.courseCode && exam.examDate === nextExam.examDate
                      return (
                        <div key={i} className={`flex items-center gap-4 px-5 py-4 transition-colors ${isNext ? 'bg-amber-500/5' : isPast ? 'opacity-40' : 'hover:bg-white/[0.03]'}`}>
                          <div className="w-12 text-center flex-shrink-0">
                            <p className="text-[10px] font-black text-white/30 uppercase">{new Date(exam.examDate).toLocaleDateString('en-IN', { month: 'short' })}</p>
                            <p className="text-xl font-black text-white leading-none">{new Date(exam.examDate).getDate()}</p>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm truncate">{exam.subject}</p>
                            <p className="text-white/40 text-xs mt-0.5 font-mono">{exam.courseCode}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${exam.session === 'FN' ? 'bg-yellow-500/15 text-yellow-400' : 'bg-purple-500/15 text-purple-400'}`}>
                              {exam.session}
                            </span>
                            {isNext && <p className="text-[10px] text-amber-400 font-bold mt-1">NEXT</p>}
                            {isPast && <p className="text-[10px] text-white/20 mt-1">DONE</p>}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            )}

            {timetable.length === 0 && !error && !isLoading && (
              <div className="text-center py-10 text-white/20">
                <p className="text-4xl mb-3">📅</p>
                <p>No timetable found for {user.dept} Year {user.year}.</p>
                <p className="text-xs mt-1">Check back after the admin uploads the timetable.</p>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="text-center py-4 text-[10px] text-white/20 font-mono border-t border-white/5">
        ExamSeat Pro · Student Portal
      </footer>
    </div>
  )
}
