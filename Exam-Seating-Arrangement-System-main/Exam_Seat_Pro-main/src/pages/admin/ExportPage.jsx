import { useState } from 'react'
import { useAdmin } from '../../context/AdminContext'
import { flattenHalls, calculateConflicts, calculateSQI, MODES } from '../../utils/seatingEngine'
import HallGrid from '../../components/HallGrid'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export default function ExportPage() {
  const { students, config, seating, timetable, nextStep } = useAdmin()
  const [isExporting, setIsExporting] = useState(false)
  const [exportedType, setExportedType] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [syncDone, setSyncDone] = useState(false)

  const flatSeating = seating.length > 0 ? flattenHalls(seating, config.mode) : []
  const allConflicts = seating.flatMap(grid => calculateConflicts(grid, config.mode))
  const { sqi, rating } = calculateSQI(allConflicts)

  const examDate = timetable.length > 0 ? timetable[0].date : new Date().toISOString().slice(0, 10)
  const fileName = `ExamSeat_${config.mode}_${examDate}`

  async function exportToExcel() {
    setIsExporting(true)
    await new Promise(r => requestAnimationFrame(r))
    try {
      const wb = XLSX.utils.book_new()

      // ── Sheet 1: Seating Arrangement ──
      const seatData = [
        ['S.No.', 'Reg. No.', 'Name', 'Department', 'Year', 'Marks', 'Hall No.', 'Seat No.', 'Row', 'Column', 'Course Code', 'Exam Mode']
      ]
      flatSeating.forEach((s, i) => {
        seatData.push([i + 1, s.regNo, s.name, s.dept, s.year, s.marks || '-', s.hall, s.seat, s.row, s.col, s.courseCode || '-', config.mode])
      })
      const ws1 = XLSX.utils.aoa_to_sheet(seatData)
      // Column widths
      ws1['!cols'] = [{ wch: 6 }, { wch: 16 }, { wch: 22 }, { wch: 12 }, { wch: 6 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 6 }, { wch: 6 }, { wch: 14 }, { wch: 12 }]
      XLSX.utils.book_append_sheet(wb, ws1, 'Seating Arrangement')

      // ── Sheet 2: Hall-wise summary ──
      const hallData = [['Hall', 'Total Students', 'Conflicts', 'SQI']]
      seating.forEach((grid, i) => {
        const c = calculateConflicts(grid, config.mode)
        const { sqi: hs } = calculateSQI(c)
        hallData.push([i + 1, grid.flat().filter(Boolean).length, c.length, hs])
      })
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(hallData), 'Hall Summary')

      // ── Sheet 3: Timetable ──
      if (timetable.length > 0) {
        const ttData = [['Date', 'Session', 'Department', 'Year', 'Course Code', 'Subject']]
        timetable.forEach(t => ttData.push([t.date, t.session, t.department, t.year, t.courseCode, t.subject]))
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ttData), 'Timetable')
      }

      XLSX.writeFile(wb, `${fileName}.xlsx`)
      setExportedType('excel')
    } catch (err) { alert('Excel export failed: ' + err.message); }
    setIsExporting(false)
  }

  async function exportToPDF() {
    setIsExporting(true)
    await new Promise(r => requestAnimationFrame(r))
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })

      // ── Cover info ──
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Exam Seating Arrangement', 14, 18)
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(`Generated: ${new Date().toLocaleString()}  |  Mode: ${config.mode === MODES.SEMESTER ? 'Semester' : 'Internal'}  |  Session: ${config.session}  |  Algorithm: ${config.algorithm}`, 14, 26)
      doc.text(`Students: ${students.length}  |  Halls: ${seating.length}  |  Conflicts: ${allConflicts.length}  |  SQI: ${sqi.toFixed(1)} (${rating})`, 14, 32)

      // ── Main seating table ──
      const tableBody = flatSeating.map((s, i) => [
        i + 1, s.regNo, s.name, s.dept, s.year, s.marks || '-', `Hall ${s.hall}`, s.seat, `R${s.row} C${s.col}`, s.courseCode || '-'
      ])

      autoTable(doc, {
        startY: 38,
        head: [['#', 'Reg No.', 'Name', 'Dept', 'Yr', 'Marks', 'Hall', 'Seat', 'Position', 'Course']],
        body: tableBody,
        theme: 'striped',
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontSize: 7.5 },
        alternateRowStyles: { fillColor: [245, 245, 255] },
        pageBreak: 'auto',
        rowPageBreak: 'avoid',
        columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 26 }, 2: { cellWidth: 40 }, 3: { cellWidth: 18 }, 4: { cellWidth: 8 }, 5: { cellWidth: 14 }, 6: { cellWidth: 16 }, 7: { cellWidth: 12 }, 8: { cellWidth: 18 }, 9: { cellWidth: 22 } }
      })

      // ── Hall summary on new page ──
      doc.addPage()
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('Hall-wise Summary', 14, 18)
      const hallBody = seating.map((grid, i) => {
        const c = calculateConflicts(grid, config.mode)
        const { sqi: hs, rating: hr } = calculateSQI(c)
        return [`Hall ${i + 1}`, grid.flat().filter(Boolean).length, c.length, `${hs} (${hr})`]
      })
      autoTable(doc, {
        startY: 24,
        head: [['Hall', 'Students', 'Conflicts', 'SQI Score']],
        body: hallBody,
        theme: 'grid',
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
      })

      doc.save(`${fileName}.pdf`)
      setExportedType('pdf')
    } catch (err) { console.error(err); alert('PDF export failed: ' + err.message); }
    setIsExporting(false)
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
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
          <p className={`text-2xl font-bold ${allConflicts.length === 0 ? 'text-green-400' : 'text-red-400'}`}>{allConflicts.length}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-white/50 text-xs uppercase tracking-wider">SQI Score</p>
          <p className={`text-2xl font-bold ${sqi >= 90 ? 'text-green-400' : sqi >= 70 ? 'text-amber-400' : 'text-red-400'}`}>{sqi.toFixed(1)}</p>
        </div>
      </div>

      {/* Export Actions */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-6">
        <h3 className="font-bold text-lg mb-2">Export Final Seating</h3>
        <p className="text-white/40 text-sm mb-4">Formatted Excel has 3 sheets: Seating, Hall Summary, Timetable. PDF is landscape A4 with striped table and hall summary page.</p>
        <div className="flex flex-wrap gap-4">
          <button onClick={exportToExcel} disabled={isExporting || seating.length === 0}
            className="btn-primary flex items-center gap-2 px-6 py-3 disabled:opacity-50">
            {isExporting ? <><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Exporting...</> : <>📊 Export Excel (.xlsx)</>}
          </button>
          <button onClick={exportToPDF} disabled={isExporting || seating.length === 0}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-bold transition-all disabled:opacity-50">
            {isExporting ? 'Exporting...' : '📄 Export PDF (Landscape)'}
          </button>
        </div>
        {exportedType && (
          <div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-green-400 text-sm">
            ✅ {exportedType === 'excel' ? 'Excel file' : 'PDF file'} exported successfully!
          </div>
        )}
      </div>

      {/* Final Preview */}
      {seating.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">Final Preview</h3>
            <input type="text" placeholder="Search student..." value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-primary-500" />
          </div>
          <div className="space-y-8">
            {seating.map((grid, idx) => (
              <div key={idx} className="bg-white/[0.02] border border-white/10 rounded-xl overflow-hidden">
                <div className="bg-white/5 px-4 py-3 border-b border-white/10 flex items-center gap-3">
                  <span className="text-xl">🏛️</span>
                  <span className="font-bold">Hall {idx + 1}</span>
                  <span className="text-white/40 text-sm">{grid.flat().filter(Boolean).length} students</span>
                </div>
                <div className="p-4">
                  <HallGrid grid={grid} hallIndex={idx} examMode={config.mode} searchTerm={searchTerm} highlightConflicts={false} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proceed to DB Sync */}
      <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-5 flex items-start gap-4">
        <span className="text-2xl">🗄️</span>
        <div className="flex-1">
          <p className="font-bold text-primary-300">Ready to sync with database?</p>
          <p className="text-white/40 text-sm mt-1">
            After exporting, click <strong>Next</strong> to push the seating data to the H2 database. Students will then see their hall &amp; seat number when they log in to the Student Portal.
          </p>
        </div>
      </div>
    </div>
  )
}
