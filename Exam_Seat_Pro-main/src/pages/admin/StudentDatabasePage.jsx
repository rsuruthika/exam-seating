import { useState, useRef } from 'react'
import { useAdmin } from '../../context/AdminContext'
import { parseCSV, generateSampleData } from '../../utils/seatingEngine'

const DEPT_COLORS = [
  'from-indigo-500 to-blue-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-purple-500',
  'from-cyan-500 to-sky-500',
  'from-lime-500 to-green-500',
  'from-fuchsia-500 to-pink-500',
]

export default function StudentDatabasePage() {
  const { students, addStudents, removeStudent, updateStudent, clearStudents } = useAdmin()
  const [editingStudent, setEditingStudent] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [error, setError] = useState(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const fileRef = useRef(null)

  function handleFile(file) {
    if (!file) return
    setError(null)

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const newStudents = parseCSV(e.target.result)
        if (newStudents.length === 0) {
          setError('No valid student records found in CSV.')
          return
        }
        addStudents(newStudents)
      } catch (err) {
        setError(err.message)
      }
    }
    reader.readAsText(file)
  }

  function handleDrop(e) {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.csv')) handleFile(file)
    else setError('Please drop a .csv file')
  }

  function handleEditClick(student) {
    setEditingStudent(student.regNo)
    setEditForm({ ...student })
  }

  function handleSaveEdit() {
    updateStudent(editingStudent, editForm)
    setEditingStudent(null)
  }

  function handleCancelEdit() {
    setEditingStudent(null)
    setEditForm({})
  }

  function handleLoadSample() {
    const sample = generateSampleData(112)
    addStudents(sample)
  }

  const uniqueDepts = [...new Set(students.map(s => s.dept))]

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      {students.length === 0 && (
        <div className="space-y-4">
          <div
            className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 cursor-pointer
              ${isDragOver
                ? 'border-primary-400 bg-primary-500/10 scale-[1.02]'
                : 'border-white/20 hover:border-primary-400/50 hover:bg-white/5'}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => handleFile(e.target.files[0])}
            />

            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500/20 to-purple-500/20 flex items-center justify-center">
                <svg className="w-8 h-8 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
              </div>

              <div>
                <p className="text-lg font-semibold text-white">Drop CSV file here or click to browse</p>
                <p className="text-sm text-white/40 mt-1">
                  Required: <span className="text-primary-400 font-mono">S. No., Reg. no., Name, Dept, Year</span>
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400 text-sm flex items-center gap-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              {error}
            </div>
          )}

          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-white/30 text-sm">or</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <button
            onClick={handleLoadSample}
            className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
            </svg>
            Load Sample Data (112 Students)
          </button>
        </div>
      )}

      {/* Student List */}
      {students.length > 0 && (
        <div className="space-y-4">
          {/* Stats & Actions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="badge bg-primary-500/20 text-primary-300 text-lg px-4 py-2">
                {students.length} Students
              </span>
              <div className="flex flex-wrap gap-2">
                {uniqueDepts.map((dept, i) => (
                  <span key={dept} className={`badge bg-gradient-to-r ${DEPT_COLORS[i % DEPT_COLORS.length]} text-white`}>
                    {dept}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="btn-secondary flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add More
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files[0])}
              />
              <button
                onClick={clearStudents}
                className="btn-secondary text-red-400 border-red-500/20 hover:bg-red-500/10"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-white/5">
                  <th className="px-4 py-3 text-left text-white/50 font-medium">S.No.</th>
                  <th className="px-4 py-3 text-left text-white/50 font-medium">Reg. No.</th>
                  <th className="px-4 py-3 text-left text-white/50 font-medium">Name</th>
                  <th className="px-4 py-3 text-left text-white/50 font-medium">Dept</th>
                  <th className="px-4 py-3 text-left text-white/50 font-medium">Year</th>
                  <th className="px-4 py-3 text-left text-white/50 font-medium">Marks</th>
                  <th className="px-4 py-3 text-right text-white/50 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.regNo} className="border-t border-white/5 hover:bg-white/5">
                    {editingStudent === s.regNo ? (
                      <>
                        <td className="px-4 py-2">{s.sno || i + 1}</td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={editForm.regNo || ''}
                            onChange={(e) => setEditForm({ ...editForm, regNo: e.target.value })}
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={editForm.name || ''}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={editForm.dept || ''}
                            onChange={(e) => setEditForm({ ...editForm, dept: e.target.value })}
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            value={editForm.year || ''}
                            onChange={(e) => setEditForm({ ...editForm, year: parseInt(e.target.value) || 1 })}
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            value={editForm.marks || ''}
                            onChange={(e) => setEditForm({ ...editForm, marks: parseFloat(e.target.value) || 0 })}
                            className="w-full bg-white/10 border border-white/20 rounded px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button onClick={handleSaveEdit} className="text-green-400 hover:text-green-300 mr-2">Save</button>
                          <button onClick={handleCancelEdit} className="text-white/40 hover:text-white/60">Cancel</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-white/70">{s.sno || i + 1}</td>
                        <td className="px-4 py-3 text-white/70 font-mono">{s.regNo}</td>
                        <td className="px-4 py-3 text-white">{s.name}</td>
                        <td className="px-4 py-3">
                          <span className={`badge bg-gradient-to-r ${DEPT_COLORS[uniqueDepts.indexOf(s.dept) % DEPT_COLORS.length]} text-white`}>
                            {s.dept}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-white/70">{s.year}</td>
                        <td className="px-4 py-3 text-white/70">{s.marks || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleEditClick(s)}
                            className="text-primary-400 hover:text-primary-300 mr-3"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => removeStudent(s.regNo)}
                            className="text-red-400 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
