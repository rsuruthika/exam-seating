import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const UPLOAD_STATES = {
  IDLE: 'IDLE',
  UPLOADING: 'UPLOADING',
  PARSING: 'PARSING',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
  CONFIRMED: 'CONFIRMED',
  SUCCESS: 'SUCCESS',
  ERROR: 'ERROR',
};

const initialTimetableEntry = {
  department: '',
  year: 1,
  courseCode: '',
  subject: '',
  date: '',
  session: 'FN',
};

export const useTimetableStore = create(
  persist(
    (set, get) => ({
      uploadState: UPLOAD_STATES.IDLE,
      progress: 0,
      parsedEntries: [],
      rawTextLines: [],
      error: null,

      setUploadState: (state) => set({ uploadState: state }),
      
      setProgress: (progress) => set({ progress }),
      
      setError: (error) => set({ 
        error, 
        uploadState: error ? UPLOAD_STATES.ERROR : get().uploadState 
      }),

      setParsedEntries: (entries) => set({ 
        parsedEntries: entries,
        uploadState: entries?.length > 0 
          ? UPLOAD_STATES.REVIEW_REQUIRED 
          : UPLOAD_STATES.IDLE
      }),

      setRawTextLines: (lines) => set({ rawTextLines: lines }),

      updateEntry: (id, updates) => set((state) => ({
        parsedEntries: state.parsedEntries.map((entry) =>
          entry.id === id ? { ...entry, ...updates } : entry
        ),
      })),

      updateEntryField: (id, field, value) => set((state) => ({
        parsedEntries: state.parsedEntries.map((entry) =>
          entry.id === id ? { ...entry, [field]: value } : entry
        ),
      })),

      removeParsedEntry: (id) => set((state) => ({
        parsedEntries: state.parsedEntries.filter((entry) => entry.id !== id),
      })),

      confirmEntries: async () => {
        const { parsedEntries } = get();
        
        set({ uploadState: UPLOAD_STATES.CONFIRMED, progress: 50 });

        try {
          const response = await fetch('/api/timetable/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parsedEntries),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.errors?.join(', ') || 'Failed to save');
          }

          set({ 
            uploadState: UPLOAD_STATES.SUCCESS, 
            progress: 100,
            parsedEntries: [],
            rawTextLines: []
          });
          
          return true;
        } catch (error) {
          set({ 
            error: error.message,
            uploadState: UPLOAD_STATES.ERROR
          });
          throw error;
        }
      },

      resetState: () => set({
        uploadState: UPLOAD_STATES.IDLE,
        progress: 0,
        parsedEntries: [],
        rawTextLines: [],
        error: null,
      }),

      uploadPdf: async (file) => {
        set({ 
          uploadState: UPLOAD_STATES.UPLOADING,
          progress: 10,
          error: null,
          rawTextLines: []
        });

        // 1. Support local Tesseract.js OCR if uploading an Image
        if (file.type.startsWith('image/')) {
          set({ uploadState: UPLOAD_STATES.PARSING, progress: 20 });
          try {
            const { createWorker } = await import('tesseract.js');
            const worker = await createWorker('eng');
            
            set({ progress: 40 });
            const { data: { text } } = await worker.recognize(file);
            await worker.terminate();
            
            set({ progress: 75 });
            const { parseRawTextToEntries } = await import('../utils/timetableParser');
            const entries = parseRawTextToEntries(text);
            const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            
            set({ 
              progress: 100,
              parsedEntries: entries,
              rawTextLines: lines,
              uploadState: entries.length > 0 
                ? UPLOAD_STATES.REVIEW_REQUIRED 
                : UPLOAD_STATES.ERROR,
              error: entries.length === 0 
                ? 'OCR completed, but failed to auto-parse any exams. Please use the Manual Entry form with the Extracted Text Clipboard.' 
                : null
            });
            
            return entries;
          } catch (ocrError) {
            set({ 
              error: 'OCR Failed: ' + ocrError.message,
              uploadState: UPLOAD_STATES.ERROR
            });
            throw ocrError;
          }
        }

        // 2. If uploading a PDF, send to backend
        const formData = new FormData();
        formData.append('file', file);

        try {
          const timer = setInterval(() => {
            const currentProgress = get().progress;
            if (currentProgress < 70) {
              set({ progress: currentProgress + 15 });
            }
          }, 500);

          set({ uploadState: UPLOAD_STATES.PARSING });

          const response = await fetch('/api/timetable/extract', {
            method: 'POST',
            body: formData,
          });

          // Fetch raw text for Clipboard side panel helper
          let textLines = [];
          try {
            const textResponse = await fetch('/api/timetable/extract-text', {
              method: 'POST',
              body: formData,
            });
            if (textResponse.ok) {
              const textData = await textResponse.json();
              if (textData.text) {
                textLines = textData.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
              }
            }
          } catch (e) {
            console.warn("Could not extract raw text for clipboard helper:", e);
          }

          clearInterval(timer);

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to parse PDF');
          }

          const data = await response.json();
          
          const entriesWithIds = (data.entries || []).map((entry, index) => ({
            ...entry,
            id: entry.id || `parsed-${Date.now()}-${index}`,
            examDate: entry.examDate || entry.date,
            confidenceScore: entry.confidenceScore || 1.0,
            requiresReview: entry.requiresReview || entry.confidenceScore < 0.8,
          }));

          set({ 
            progress: 100,
            parsedEntries: entriesWithIds,
            rawTextLines: textLines.length > 0 ? textLines : (entriesWithIds.map(e => `${e.department} | ${e.courseCode} | ${e.subject}`)),
            uploadState: entriesWithIds.length > 0 
              ? UPLOAD_STATES.REVIEW_REQUIRED 
              : UPLOAD_STATES.ERROR
          });

          return entriesWithIds;
        } catch (error) {
          set({ 
            error: error.message,
            uploadState: UPLOAD_STATES.ERROR
          });
          throw error;
        }
      },

      getBaseDepartments: (students) => {
        if (!students || !Array.isArray(students)) return [];
        
        const baseDepts = new Set();
        students.forEach((student) => {
          if (student?.dept) {
            const base = student.dept.split(' ')[0].trim();
            if (base) baseDepts.add(base);
          }
        });
        
        return Array.from(baseDepts).sort();
      },
    }),
    {
      name: 'examseat-timetable-v1',
      partialize: (state) => ({
        parsedEntries: state.parsedEntries,
      }),
    }
  )
);