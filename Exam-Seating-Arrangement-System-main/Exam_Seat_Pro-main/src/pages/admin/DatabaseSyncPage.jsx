import { useState, useEffect } from 'react'
import { useAdmin } from '../../context/AdminContext'
import { flattenHalls, MODES } from '../../utils/seatingEngine'

export default function DatabaseSyncPage() {
  const { students, seating, config, timetable } = useAdmin()
  const [syncState, setSyncState] = useState('idle') // idle | syncing | done | error
  const [syncLog, setSyncLog] = useState([])
  const [backendOnline, setBackendOnline] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    checkBackend()
  }, [])

  async function checkBackend() {
    try {
      const res = await fetch('/api/allocations', { signal: AbortSignal.timeout(3000) })
      setBackendOnline(res.ok || res.status === 404 || res.status === 403)
    } catch { setBackendOnline(false) }
  }

  function addLog(msg, type = 'info') {
    setSyncLog(prev => [...prev, { msg, type, time: new Date().toLocaleTimeString() }])
  }

  async function handleSync() {
    setSyncState('syncing')
    setSyncLog([])
    setErrorMsg('')

    const flat = flattenHalls(seating, config.mode)

    try {
      addLog(`Syncing ${students.length} students...`, 'info')
      const studentRes = await fetch('/api/students/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(students.map(s => ({ regNo: s.regNo, sno: s.sno, name: s.name, dept: s.dept, year: s.year, marks: s.marks }))),
      })
      if (!studentRes.ok) throw new Error(`Student sync failed: ${studentRes.statusText}`)
      addLog(`✅ ${students.length} students synced to database`, 'success')

      addLog(`Syncing ${flat.length} seat allocations...`, 'info')
      // Build payload: generate a fallback regNo for any student missing one,
      // then deduplicate by regNo to avoid unique-constraint violations
      const seenRegNos = new Set()
      const allocationsPayload = []
      let skipped = 0
      for (const f of flat) {
        let reg = (f.regNo || f.id || '').toString().trim()
        if (!reg) {
          // Generate a deterministic fallback from name + hall + seat
          reg = `AUTO-H${f.hall}-S${f.seat}`
        }
        if (seenRegNos.has(reg)) { skipped++; continue }
        seenRegNos.add(reg)
        allocationsPayload.push({
          regNo: reg,
          name: f.name,
          dept: f.dept,
          examYear: f.year,
          marks: f.marks,
          hall: f.hall,
          seat: f.seat,
          seatRow: f.row,
          seatCol: f.col,
          examMode: config.mode
        })
      }
      if (skipped > 0) addLog(`⚠️ ${skipped} duplicate entries skipped`, 'warn')
      const allocRes = await fetch('/api/allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allocations: allocationsPayload }),
      })
      if (!allocRes.ok) {
        const errText = await allocRes.text().catch(() => allocRes.statusText)
        throw new Error(`Allocation sync failed: ${allocRes.statusText} — ${errText.slice(0, 200)}`)
      }
      const allocData = await allocRes.json()
      addLog(`✅ ${allocationsPayload.length} seat allocations saved`, 'success')


      if (timetable.length > 0) {
        addLog(`Syncing ${timetable.length} timetable entries...`, 'info')
        const ttRes = await fetch('/api/timetable/save-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(timetable.map(t => ({
            department: t.department, year: t.year, courseCode: t.courseCode,
            subject: t.subject, examDate: t.date, session: t.session
          }))),
        })
        if (!ttRes.ok) { addLog('⚠️ Timetable sync failed (non-critical)', 'warn') }
        else addLog(`✅ Timetable synced successfully`, 'success')
      }

      addLog('🎉 All data synced! Students can now log in to view their seats.', 'success')
      setSyncState('done')
    } catch (err) {
      addLog(`❌ ${err.message}`, 'error')
      setErrorMsg(err.message)
      setSyncState('error')
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold">Database Sync</h2>
        <p className="text-white/40 mt-1 text-sm">Push all seating allocations to the H2 database so students can view their seats in the portal.</p>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Students', value: students.length, icon: '👥' },
          { label: 'Allocations', value: flattenHalls(seating, config.mode).length, icon: '💺' },
          { label: 'Timetable Entries', value: timetable.length, icon: '📅' },
        ].map(({ label, value, icon }) => (
          <div key={label} className="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
            <div className="text-2xl mb-1">{icon}</div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-white/40 text-xs mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Backend status */}
      <div className={`p-4 rounded-xl border flex items-center gap-3 ${backendOnline ? 'bg-green-500/10 border-green-500/20' : 'bg-red-500/10 border-red-500/20'}`}>
        <div className={`w-3 h-3 rounded-full ${backendOnline ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        <div>
          <p className={`font-bold text-sm ${backendOnline ? 'text-green-400' : 'text-red-400'}`}>
            Backend {backendOnline ? 'Online (port 8080)' : 'Offline'}
          </p>
          {!backendOnline && <p className="text-white/40 text-xs mt-0.5">Start the Spring Boot backend: <code className="text-amber-400">npm run backend</code></p>}
        </div>
        <button onClick={checkBackend} className="ml-auto text-xs text-white/40 hover:text-white/70 border border-white/10 px-2 py-1 rounded-lg">Recheck</button>
      </div>

      {/* Sync button */}
      {syncState === 'idle' || syncState === 'error' ? (
        <button onClick={handleSync} disabled={!backendOnline || seating.length === 0}
          className="btn-primary w-full py-4 text-lg font-bold flex items-center justify-center gap-3 disabled:opacity-50">
          <span>🗄️</span>
          Sync to Database
        </button>
      ) : syncState === 'syncing' ? (
        <div className="flex items-center gap-3 p-4 bg-primary-500/10 border border-primary-500/20 rounded-xl">
          <div className="w-6 h-6 border-2 border-primary-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
          <span className="text-primary-300 font-medium">Syncing data...</span>
        </div>
      ) : (
        <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
          <p className="text-green-400 font-bold text-lg">✅ Sync Complete!</p>
          <p className="text-white/50 text-sm mt-1">Students can now log in and see their assigned hall and seat number.</p>
        </div>
      )}

      {/* Log */}
      {syncLog.length > 0 && (
        <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-2 max-h-64 overflow-y-auto font-mono text-xs">
          {syncLog.map((entry, i) => (
            <div key={i} className={`flex items-start gap-2 ${entry.type === 'error' ? 'text-red-400' : entry.type === 'success' ? 'text-green-400' : entry.type === 'warn' ? 'text-amber-400' : 'text-white/60'}`}>
              <span className="text-white/20 flex-shrink-0">{entry.time}</span>
              <span>{entry.msg}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
