import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { flattenHalls, MODES } from '../utils/seatingEngine'

const AdminContext = createContext(null)

const STORAGE_KEY = 'examseat_pro_admin_v2'
const LEGACY_KEY = 'examseat_pro_data'

const DEFAULT_CONFIG = {
  mode: MODES.SEMESTER,
  session: 'FN',
  algorithm: 'optimized',
}

function loadFromStorage() {
  try {
    // Try new format first
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
    
    // Try legacy format migration
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const data = JSON.parse(legacy)
      return {
        students: data.students || [],
        timetable: [],
        config: {
          mode: data.examMode || MODES.SEMESTER,
          session: 'FN',
          algorithm: data.algorithm || 'optimized',
        },
        seating: data.halls || [],
        currentStep: 0,
      }
    }
  } catch { /* ignore */ }
  return null
}

function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch { /* ignore */ }
}

export function AdminProvider({ children }) {
  const [students, setStudents] = useState([])
  const [timetable, setTimetable] = useState([])
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [seating, setSeating] = useState([])
  const [currentStep, setCurrentStep] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [generationProgress, setGenerationProgress] = useState(0)
  const [optimizationStats, setOptimizationStats] = useState(null)
  
  // Web Worker ref
  const workerRef = useRef(null)
  const pendingResolveRef = useRef(null)

  // Load on mount
  useEffect(() => {
    const saved = loadFromStorage()
    if (saved) {
      setStudents(saved.students || [])
      setTimetable(saved.timetable || [])
      setConfig(saved.config || DEFAULT_CONFIG)
      setSeating(saved.seating || [])
      setCurrentStep(saved.currentStep || 0)
    }
  }, [])

  // Persist on change
  useEffect(() => {
    saveToStorage({ students, timetable, config, seating, currentStep })
  }, [students, timetable, config, seating, currentStep])

  // Initialize Web Worker
  useEffect(() => {
    workerRef.current = new Worker(
      new URL('../workers/seatingWorker.js', import.meta.url),
      { type: 'module' }
    )
    
    workerRef.current.onmessage = (e) => {
      const { type, result, stats, progress, error, currentHall, totalHalls, elapsed } = e.data
      
      if (type === 'progress') {
        setGenerationProgress(progress)
        setOptimizationStats({ currentHall, totalHalls, elapsed })
      } else if (type === 'complete') {
        if (pendingResolveRef.current) {
          pendingResolveRef.current({ result, stats })
          pendingResolveRef.current = null
        }
      } else if (type === 'error') {
        console.error('Worker error:', error)
        if (pendingResolveRef.current) {
          pendingResolveRef.current({ error })
          pendingResolveRef.current = null
        }
      }
    }
    
    return () => {
      workerRef.current?.terminate()
    }
  }, [])

  const addStudents = useCallback((newStudents) => {
    setStudents(prev => [...prev, ...newStudents])
  }, [])

  const removeStudent = useCallback((regNo) => {
    setStudents(prev => prev.filter(s => s.regNo !== regNo))
    setSeating([]) // Reset seating when students change
  }, [])

  const updateStudent = useCallback((regNo, updates) => {
    setStudents(prev => prev.map(s => s.regNo === regNo ? { ...s, ...updates } : s))
    setSeating([])
  }, [])

  const clearStudents = useCallback(() => {
    setStudents([])
    setSeating([])
  }, [])

  const addTimetableEntry = useCallback((entry) => {
    setTimetable(prev => [...prev, { ...entry, id: Date.now() }])
  }, [])

  const removeTimetableEntry = useCallback((id) => {
    setTimetable(prev => prev.filter(e => e.id !== id))
  }, [])

  const updateTimetableEntry = useCallback((id, updates) => {
    setTimetable(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e))
  }, [])

  const uploadTimetablePdf = useCallback(async (file) => {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await fetch('/api/timetable/upload', {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) throw new Error('Failed to parse PDF')
    return response.json()
  }, [])

  const saveParsedTimetable = useCallback(async (entries) => {
    const response = await fetch('/api/timetable/save-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entries)
    })
    
    if (!response.ok) throw new Error('Failed to save timetable')
    const saved = await response.json()
    setTimetable(prev => [...prev, ...saved])
    return saved
  }, [])

  const updateConfig = useCallback((updates) => {
    setConfig(prev => ({ ...prev, ...updates }))
  }, [])

  const runWorkerTask = useCallback((type, data) => {
    return new Promise((resolve) => {
      if (!workerRef.current) {
        resolve({ error: 'Worker not initialized' })
        return
      }
      pendingResolveRef.current = resolve
      workerRef.current.postMessage({ type, ...data })
    })
  }, [])

  const generateSeating = useCallback(async () => {
    // Data guard: check students exist
    if (!students || !Array.isArray(students) || students.length === 0) {
      console.warn('Cannot generate seating: No students provided')
      alert('Please add students first!')
      return
    }
    
    // Data guard: check config is valid
    if (!config || !config.mode || !config.algorithm) {
      console.warn('Cannot generate seating: Invalid configuration')
      return
    }
    
    console.log('Starting generation with:', { 
      studentCount: students.length, 
      mode: config.mode, 
      algorithm: config.algorithm 
    })
    
    setIsGenerating(true)
    setGenerationProgress(0)
    setOptimizationStats(null)
    
    try {
      const validStudents = students.filter(s => s && (s.id || s.regNo))
      console.log('Valid students for seating:', validStudents.length)
      
      if (validStudents.length === 0) {
        console.error('No valid students found after filtering')
        alert('No valid students found. Please check student data.')
        setIsGenerating(false)
        return
      }
      
      const { result, stats, error } = await runWorkerTask('generate', {
        students: validStudents,
        config
      })
      
      if (error) {
        console.error('Generation error:', error)
        alert('Generation failed: ' + error)
      } else if (result && Array.isArray(result)) {
        console.log('Generation complete! Halls:', result.length)
        setSeating(result)
        setOptimizationStats(stats)
      } else {
        console.warn('Invalid result from worker:', result)
        alert('Generation returned invalid result')
      }
    } catch (err) {
      console.error('Unexpected error during generation:', err)
      alert('Generation failed: ' + err.message)
    } finally {
      setIsGenerating(false)
      setGenerationProgress(0)
    }
  }, [students, config, runWorkerTask])

  // Regenerate: uses maximum intelligence (tries multiple algorithms, picks best)
  const regenerateSeating = useCallback(async () => {
    if (!students || students.length === 0) { alert('No students to arrange!'); return; }
    setIsGenerating(true)
    setGenerationProgress(0)
    setOptimizationStats(null)
    try {
      const validStudents = students.filter(s => s && (s.id || s.regNo))
      const { result, stats, error } = await runWorkerTask('regenerate_fix', {
        students: validStudents,
        config
      })
      if (error) { console.error('Regeneration error:', error); alert('Regeneration failed: ' + error); }
      else if (result && Array.isArray(result)) { setSeating(result); setOptimizationStats(stats); }
    } catch (err) { console.error(err); alert('Regeneration failed: ' + err.message); }
    finally { setIsGenerating(false); setGenerationProgress(0); }
  }, [students, config, runWorkerTask])

  const runAutoOptimize = useCallback(() => regenerateSeating(), [regenerateSeating])

  const clearSeating = useCallback(() => {
    setSeating([])
  }, [])

  // Swap seats between two positions (supports cross‑hall moves)
  const swapSeats = useCallback((source, target) => {
    // source / target shape: { hallIndex, row, col }
    setSeating(prev => {
      const newSeating = prev.map(hall => hall.map(row => row.slice()))
      const srcHall = newSeating[source.hallIndex]
      const tgtHall = newSeating[target.hallIndex]
      if (!srcHall || !tgtHall) return prev
      const srcStudent = srcHall[source.row][source.col]
      const tgtStudent = tgtHall[target.row][target.col]

      // Perform swap / move
      if (srcStudent && tgtStudent) {
        const srcCopy = { ...srcStudent, row: target.row, col: target.col, hall: target.hallIndex + 1 }
        const tgtCopy = { ...tgtStudent, row: source.row, col: source.col, hall: source.hallIndex + 1 }
        srcHall[source.row][source.col] = tgtCopy
        tgtHall[target.row][target.col] = srcCopy
      } else if (srcStudent && !tgtStudent) {
        const srcCopy = { ...srcStudent, row: target.row, col: target.col, hall: target.hallIndex + 1 }
        srcHall[source.row][source.col] = null
        tgtHall[target.row][target.col] = srcCopy
      } else if (!srcStudent && tgtStudent) {
        const tgtCopy = { ...tgtStudent, row: source.row, col: source.col, hall: source.hallIndex + 1 }
        tgtHall[target.row][target.col] = null
        srcHall[source.row][source.col] = tgtCopy
      }
      return newSeating
    })
  }, [])

  const goToStep = useCallback((step) => {
    setCurrentStep(Math.max(0, Math.min(step, 5)))
  }, [])

  const nextStep = useCallback(() => {
    setCurrentStep(prev => Math.min(prev + 1, 5))
  }, [])

  const prevStep = useCallback(() => {
    setCurrentStep(prev => Math.max(prev - 1, 0))
  }, [])

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: return students.length > 0
      case 1: return timetable.length > 0
      case 2: return true // Config always valid
      case 3: return seating.length > 0
      case 4: return true
      case 5: return true
      default: return false
    }
  }, [currentStep, students.length, timetable.length, seating.length])

  const value = {
    students,
    timetable,
    config,
    seating,
    currentStep,
    isGenerating,
    isOptimizing,
    generationProgress,
    optimizationStats,
    runAutoOptimize,
    addStudents,
    removeStudent,
    updateStudent,
    clearStudents,
    addTimetableEntry,
    removeTimetableEntry,
    updateTimetableEntry,
    uploadTimetablePdf,
    saveParsedTimetable,
    updateConfig,
    generateSeating,
    regenerateSeating,
    clearSeating,
    goToStep,
    nextStep,
    prevStep,
    canProceed,
    swapSeats,
  }

  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  )
}

export function useAdmin() {
  const context = useContext(AdminContext)
  if (!context) {
    throw new Error('useAdmin must be used within AdminProvider')
  }
  return context
}
