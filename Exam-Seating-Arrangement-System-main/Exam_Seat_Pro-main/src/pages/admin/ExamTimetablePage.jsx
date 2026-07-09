import { useState, useCallback, useMemo } from 'react'
import { useAdmin } from '../../context/AdminContext'
import { useTimetableStore, UPLOAD_STATES } from '../../stores/timetableStore'
import PDFUploadZone from '../../components/timetable/PDFUploadZone'
import SmartReviewTable from '../../components/timetable/SmartReviewTable'

export default function ExamTimetablePage() {
  const { 
    timetable, 
    addTimetableEntry, 
    removeTimetableEntry, 
    updateTimetableEntry, 
    saveParsedTimetable,
    students 
  } = useAdmin()
  
  const { 
    uploadState,
    parsedEntries,
    rawTextLines,
    getBaseDepartments,
    setUploadState,
    setParsedEntries,
    resetState
  } = useTimetableStore()
  
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({
    department: '',
    year: 1,
    courseCode: '',
    subject: '',
    date: '',
    session: 'FN',
  })
  
  const [activeDragField, setActiveDragField] = useState(null)

  const baseDepartments = useMemo(() => {
    return getBaseDepartments(students)
  }, [students, getBaseDepartments])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (editingId) {
      updateTimetableEntry(editingId, form)
      setEditingId(null)
    } else {
      addTimetableEntry(form)
    }
    setShowForm(false)
    setForm({ department: '', year: 1, courseCode: '', subject: '', date: '', session: 'FN' })
  }

  const handleEdit = (entry) => {
    setEditingId(entry.id)
    setForm({
      department: entry.department,
      year: entry.year,
      courseCode: entry.courseCode,
      subject: entry.subject,
      date: entry.date,
      session: entry.session,
    })
    setShowForm(true)
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingId(null)
    setForm({ department: '', year: 1, courseCode: '', subject: '', date: '', session: 'FN' })
  }

  const handleDragOver = (e, field) => {
    e.preventDefault()
    setActiveDragField(field)
  }

  const handleDragLeave = () => {
    setActiveDragField(null)
  }

  const handleDrop = (e, field) => {
    e.preventDefault()
    setActiveDragField(null)
    const text = e.dataTransfer.getData('text/plain')
    if (text) {
      if (field === 'year') {
        const matches = text.match(/[1-4]/)
        if (matches) {
          setForm(prev => ({ ...prev, year: parseInt(matches[0]) }))
        }
      } else {
        setForm(prev => ({ ...prev, [field]: text.trim() }))
      }
    }
  }

  const groupedEntries = useMemo(() => {
    return timetable.reduce((acc, entry) => {
      const key = `${entry.date} ${entry.session}`
      if (!acc[key]) acc[key] = []
      acc[key].push(entry)
      return acc
    }, {})
  }, [timetable])

  const showReviewTable = uploadState === UPLOAD_STATES.REVIEW_REQUIRED && parsedEntries?.length > 0
  const hasClipboard = rawTextLines && rawTextLines.length > 0

  return (
    <div className="space-y-8 animate-in fade-in duration-500 text-white">
      <div className="flex flex-col xl:flex-row gap-8 items-start">
        {/* Main Content Area */}
        <div className="flex-1 w-full space-y-8">
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1">
              <PDFUploadZone />
            </div>

            <div className="flex items-center gap-4">
              <div className="h-16 w-px bg-white/10 hidden lg:block" />
              {!showForm && !showReviewTable && (
                <button
                  onClick={() => setShowForm(true)}
                  className="btn-primary py-5 px-10 rounded-2xl flex items-center gap-3 shadow-[0_20px_50px_rgba(59,130,246,0.3)] hover:shadow-primary-500/40 transition-all font-bold text-lg border border-primary-400/20"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Manual Entry
                </button>
              )}
            </div>
          </div>

          {showReviewTable && (
            <SmartReviewTable departments={baseDepartments} />
          )}

          {showForm && (
            <div className="bg-white/5 border border-white/10 rounded-3xl p-10 backdrop-blur-3xl animate-in slide-in-from-right duration-500 border-t-white/20 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-primary-500/10 rounded-full blur-[80px]" />
              
              <div className="flex items-center gap-4 mb-8">
                <div className="w-1.5 h-8 bg-primary-500 rounded-full shadow-[0_0_15px_rgba(59,130,246,0.8)]" />
                <div>
                  <h3 className="font-black text-2xl text-white tracking-tight">
                    {editingId ? 'Edit Entry' : 'New Schedule Entry'}
                  </h3>
                  {hasClipboard && (
                    <p className="text-white/40 text-xs mt-1">
                      Tip: Drag and drop text from the Clipboard helper on the right directly into these inputs!
                    </p>
                  )}
                </div>
              </div>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 relative z-10">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Department</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    onDragOver={(e) => handleDragOver(e, 'department')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'department')}
                    className={`w-full bg-white/5 border rounded-2xl px-5 py-4 text-white focus:ring-2 focus:ring-primary-500/50 focus:border-transparent transition-all outline-none appearance-none cursor-pointer ${
                      activeDragField === 'department' ? 'border-primary-500 bg-primary-500/15 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/10'
                    }`}
                    required
                  >
                    <option value="" className="bg-surface-800">Select Department</option>
                    {baseDepartments.map(dept => (
                      <option key={dept} value={dept} className="bg-surface-800">{dept}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Year</label>
                  <select
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: parseInt(e.target.value) })}
                    onDragOver={(e) => handleDragOver(e, 'year')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'year')}
                    className={`w-full bg-white/5 border rounded-2xl px-5 py-4 text-white focus:ring-2 focus:ring-primary-500/50 transition-all outline-none appearance-none cursor-pointer ${
                      activeDragField === 'year' ? 'border-primary-500 bg-primary-500/15 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/10'
                    }`}
                  >
                    {[1, 2, 3, 4].map(y => (
                      <option key={y} value={y} className="bg-surface-800">Year {y}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Course Code</label>
                  <input
                    type="text"
                    value={form.courseCode}
                    onChange={(e) => setForm({ ...form, courseCode: e.target.value })}
                    onDragOver={(e) => handleDragOver(e, 'courseCode')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'courseCode')}
                    placeholder="e.g., CS304"
                    className={`w-full bg-white/5 border rounded-2xl px-5 py-4 text-white placeholder-white/10 focus:ring-2 focus:ring-primary-500/50 transition-all outline-none ${
                      activeDragField === 'courseCode' ? 'border-primary-500 bg-primary-500/15 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/10'
                    }`}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Subject Title</label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    onDragOver={(e) => handleDragOver(e, 'subject')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'subject')}
                    placeholder="e.g., Artificial Intelligence"
                    className={`w-full bg-white/5 border rounded-2xl px-5 py-4 text-white placeholder-white/10 focus:ring-2 focus:ring-primary-500/50 transition-all outline-none ${
                      activeDragField === 'subject' ? 'border-primary-500 bg-primary-500/15 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/10'
                    }`}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Exam Date</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    onDragOver={(e) => handleDragOver(e, 'date')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'date')}
                    className={`w-full bg-white/5 border rounded-2xl px-5 py-4 text-white focus:ring-2 focus:ring-primary-500/50 transition-all outline-none [color-scheme:dark] ${
                      activeDragField === 'date' ? 'border-primary-500 bg-primary-500/15 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'border-white/10'
                    }`}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-black ml-1">Session</label>
                  <div className="grid grid-cols-2 gap-3">
                    {['FN', 'AN'].map(session => (
                      <button
                        key={session}
                        type="button"
                        onClick={() => setForm({ ...form, session })}
                        className={`py-4 rounded-2xl font-black text-xs tracking-widest transition-all border ${
                          form.session === session
                            ? 'bg-primary-500 text-white shadow-[0_10px_20px_rgba(59,130,246,0.4)] border-primary-400'
                            : 'bg-white/5 text-white/40 hover:bg-white/10 border-white/5'
                        }`}
                      >
                        {session}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2 lg:col-span-3 flex gap-4 justify-end mt-8 border-t border-white/10 pt-8">
                  <button 
                    type="button" 
                    onClick={handleCancel} 
                    className="px-8 py-4 bg-white/5 hover:bg-white/10 rounded-2xl text-white/60 font-bold transition-all border border-white/5"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-16 py-4 bg-primary-500 hover:bg-primary-600 rounded-2xl text-white font-black shadow-[0_20px_40px_rgba(59,130,246,0.3)] transition-all transform hover:scale-[1.02] active:scale-95"
                  >
                    {editingId ? 'Update Entry' : 'Create Entry'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-6 pt-4">
            {timetable.length === 0 && !showReviewTable ? (
              <div className="text-center py-24 bg-white/[0.01] border-2 border-dashed border-white/5 rounded-[3rem] group hover:border-primary-500/20 transition-all">
                <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-6 transform group-hover:rotate-12 transition-transform duration-500">
                  <svg className="w-10 h-10 text-white/10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-2xl font-black text-white/20 tracking-tight">Calendar is empty</p>
                <p className="text-white/10 mt-2 font-medium">Upload a blueprint or map entries manually.</p>
              </div>
            ) : (
              Object.entries(groupedEntries)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, entries]) => {
                  const entryDate = entries[0]?.date || key.split(' ')[0];
                  const monthName = new Date(entryDate).toLocaleString('default', { month: 'short' }).toUpperCase();
                  const dayNum = new Date(entryDate).getDate();
                  
                  return (
                    <div key={key} className="bg-white/[0.02] border border-white/10 rounded-[2rem] overflow-hidden backdrop-blur-xl group hover:border-primary-500/40 transition-all duration-500 shadow-2xl relative">
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      
                      <div className="bg-white/[0.04] px-8 py-6 flex items-center justify-between border-b border-white/5">
                        <div className="flex items-center gap-6">
                          <div className="w-12 h-14 bg-surface-950 rounded-2xl flex flex-col items-center justify-center border border-white/10 shadow-inner">
                            <span className="text-[10px] font-black text-primary-500/80 uppercase tracking-tighter leading-none mb-1">{monthName}</span>
                            <span className="text-2xl font-black text-white leading-none">{dayNum || entries[0].date?.split('-')[2]}</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-3">
                              <span className="font-black text-xl text-white tracking-tight">{entries[0].date}</span>
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest border ${entries[0].session === 'FN' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' : 'bg-purple-500/10 text-purple-400 border-purple-500/20'}`}>
                                {entries[0].session}
                              </span>
                            </div>
                            <p className="text-xs text-white/40 font-bold uppercase tracking-widest mt-1.5">{entries.length} scheduled examinations</p>
                          </div>
                        </div>
                      </div>
                      <div className="p-4 overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-white/20 text-[10px] uppercase tracking-[0.3em] font-black">
                              <th className="px-6 py-4">Department</th>
                              <th className="px-6 py-4">Period</th>
                              <th className="px-6 py-4">Subject & Identity</th>
                              <th className="px-6 py-4 text-right">Settings</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {entries.map((entry) => (
                              <tr key={entry.id} className="hover:bg-white/[0.03] transition-colors group/row">
                                <td className="px-6 py-5">
                                  <span className="px-3 py-1 bg-white/5 rounded-lg text-xs font-black text-white/80 border border-white/5 tracking-wider">{entry.department}</span>
                                </td>
                                <td className="px-6 py-5 text-white/40 font-black">YEAR {entry.year}</td>
                                <td className="px-6 py-5">
                                  <div className="flex items-center gap-4">
                                    <div className="bg-primary-500/10 px-2 py-1 rounded border border-primary-500/20">
                                      <span className="font-mono text-xs text-primary-400 font-bold">{entry.courseCode}</span>
                                    </div>
                                    <span className="font-bold text-white/90 tracking-tight">{entry.subject}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-5 text-right">
                                  <div className="flex items-center justify-end gap-2 opacity-0 group-hover/row:opacity-100 transition-opacity">
                                    <button onClick={() => handleEdit(entry)} className="w-9 h-9 flex items-center justify-center bg-white/5 hover:bg-primary-500/20 text-white/20 hover:text-primary-400 rounded-xl transition-all border border-white/5">
                                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </button>
                                    <button onClick={() => removeTimetableEntry(entry.id)} className="w-9 h-9 flex items-center justify-center bg-white/5 hover:bg-red-500/20 text-white/20 hover:text-red-400 rounded-xl transition-all border border-white/5">
                                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

        {/* Extracted Text Clipboard Side Panel */}
        {hasClipboard && (
          <div className="w-full xl:w-[22rem] bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-3xl xl:sticky xl:top-6 self-start max-h-[85vh] overflow-y-auto shadow-2xl flex flex-col border-t-white/20 animate-in slide-in-from-right duration-500">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-1.5 h-6 bg-primary-500 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.6)]" />
              <h4 className="font-black text-lg text-white">OCR Text Clipboard</h4>
            </div>
            <p className="text-white/40 text-[11px] leading-relaxed mb-4 font-medium">
              We detected raw text blocks in the document. Drag and drop any line directly into the form fields on the left to populate them!
            </p>
            <div className="space-y-2 overflow-y-auto pr-1">
              {rawTextLines.map((line, idx) => (
                <div
                  key={idx}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', line);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  className="p-3 bg-white/5 hover:bg-primary-500/10 border border-white/5 hover:border-primary-500/30 rounded-xl cursor-grab active:cursor-grabbing text-xs text-white/70 transition-all select-none flex items-center justify-between group"
                >
                  <span className="truncate pr-2 font-medium">{line}</span>
                  <span className="text-[10px] text-white/20 group-hover:text-primary-400 font-bold uppercase tracking-wider transition-colors shrink-0">Drag</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}