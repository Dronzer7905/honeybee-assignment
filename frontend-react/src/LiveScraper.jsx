import React, { useState, useEffect, useRef } from 'react'
import { Rocket, Search, CheckCircle, AlertCircle, Loader2, Terminal, ExternalLink, X } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
const API_KEY = import.meta.env.VITE_API_KEY || 'honeybee_secure_token_2024'

const SUGGESTIONS = [
  "Hotels in Delhi", "Restaurants in Mumbai", "Cafes in Bangalore",
  "Gyms in Chennai", "Hospitals in Pune", "Schools in Hyderabad",
  "Lawyers in Jaipur", "Dentists in Kolkata", "Salons in Noida",
  "Pharmacies in Ahmedabad", "Pet Shops in Gurgaon", "Bakeries in Lucknow"
]

export default function LiveScraper({ onComplete }) {
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState(15)
  const [sessionId, setSessionId] = useState(null)
  const [progress, setProgress] = useState(null)
  const [isStarting, setIsStarting] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const logRef = useRef(null)
  const intervalRef = useRef(null)

  // poll progress
  useEffect(() => {
    if (!sessionId) return
    intervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/scrape-progress/${sessionId}`)
        const data = await res.json()
        setProgress(data)
        if (data.done) {
          clearInterval(intervalRef.current)
          if (onComplete) onComplete()
        }
      } catch (e) { console.error(e) }
    }, 1500)
    return () => clearInterval(intervalRef.current)
  }, [sessionId])

  // auto-scroll log
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [progress?.logs?.length])

  async function startScrape() {
    if (!query.trim()) return
    setIsStarting(true)
    try {
      const res = await fetch(`${API_URL}/scrape-live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify({ query: query.trim(), target })
      })
      if (!res.ok) { const e = await res.json(); alert(e.detail || 'Failed'); return }
      const data = await res.json()
      setSessionId(data.session_id)
      setProgress({ status: 'starting', query: query.trim(), target, found: 0, logs: [], results: [], done: false })
    } catch (e) { alert('Could not reach backend') }
    finally { setIsStarting(false) }
  }

  function reset() {
    clearInterval(intervalRef.current)
    setSessionId(null)
    setProgress(null)
    setQuery('')
  }

  const pct = progress ? Math.min(100, Math.round((progress.found / progress.target) * 100)) : 0
  const isDone = progress?.done
  const isError = progress?.status === 'error'
  const isRunning = sessionId && !isDone

  const statusColor = isDone ? (isError ? 'text-red-500' : 'text-emerald-500') : 'text-amber-500'
  const statusIcon = isDone ? (isError ? <AlertCircle size={16}/> : <CheckCircle size={16}/>) : <Loader2 size={16} className="animate-spin"/>
  const statusText = isDone ? (isError ? 'Error' : 'Complete') : progress?.status === 'found' ? 'Extracting...' : 'Scraping...'

  return (
    <div className="bg-white rounded-xl border border-slate-200 card-shadow overflow-hidden">
      {/* header bar */}
      <button onClick={() => setExpanded(!expanded)}
        className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-white">
            <Search size={18}/>
          </div>
          <div className="text-left">
            <h3 className="font-bold text-base">Live Scraper</h3>
            <p className="text-xs text-slate-400">Search any business category &amp; watch results come in</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isRunning && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
              <Loader2 size={12} className="animate-spin"/> {progress.found}/{progress.target}
            </span>
          )}
          <span className="text-slate-300 text-lg">{expanded ? '▲' : '▼'}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-6 py-5 space-y-5">
          {/* input area */}
          {!sessionId && (
            <>
              <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-grow relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                  <input type="text" value={query} onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && startScrape()}
                    placeholder="e.g. Restaurants in Mumbai"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-200 outline-none"/>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <label className="text-xs text-slate-500 whitespace-nowrap">Target:</label>
                  <input type="range" min={5} max={100} step={5} value={target}
                    onChange={e => setTarget(+e.target.value)}
                    className="w-24 accent-indigo-600"/>
                  <span className="text-sm font-bold text-indigo-600 w-6">{target}</span>
                </div>
                <button onClick={startScrape} disabled={!query.trim() || isStarting}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:opacity-90 transition-all text-sm font-bold disabled:opacity-40 shrink-0">
                  <Rocket size={16}/> {isStarting ? 'Starting...' : 'Start Scraping'}
                </button>
              </div>
              {/* suggestions */}
              <div className="flex flex-wrap gap-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase mr-1 self-center">Try:</span>
                {SUGGESTIONS.slice(0, 6).map(s => (
                  <button key={s} onClick={() => setQuery(s)}
                    className="px-2.5 py-1 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-full text-[11px] text-slate-500 hover:text-indigo-600 transition-colors">
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* progress area */}
          {progress && (
            <div className="space-y-4">
              {/* status bar */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={statusColor}>{statusIcon}</span>
                  <span className="text-sm font-bold text-slate-700">{statusText}</span>
                  <span className="text-xs text-slate-400">— "{progress.query}"</span>
                </div>
                <span className="text-sm font-bold text-indigo-600">{progress.found} / {progress.target}</span>
              </div>

              {/* progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${isDone && !isError ? 'bg-emerald-500' : isError ? 'bg-red-400' : 'bg-gradient-to-r from-indigo-500 to-purple-500 animate-pulse'}`}
                  style={{ width: `${pct}%` }}/>
              </div>

              {/* live log */}
              <div className="bg-slate-900 rounded-lg overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <Terminal size={12}/> Live Log
                </div>
                <div ref={logRef} className="p-3 max-h-48 overflow-y-auto font-mono text-xs space-y-0.5 custom-scrollbar">
                  {progress.logs.map((log, i) => (
                    <div key={i} className={`${log.type === 'error' ? 'text-red-400' : log.type === 'found' ? 'text-emerald-400' : log.type === 'db' ? 'text-amber-400' : log.type === 'complete' ? 'text-emerald-300 font-bold' : 'text-slate-400'}`}>
                      <span className="text-slate-600 mr-2">{String(i+1).padStart(2,'0')}</span>
                      {log.message}
                    </div>
                  ))}
                  {!isDone && progress.logs.length > 0 && (
                    <div className="text-slate-600 animate-pulse">▋</div>
                  )}
                </div>
              </div>

              {/* found leads preview */}
              {progress.results.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Recently Found</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {progress.results.slice(-6).reverse().map((r, i) => (
                      <div key={i} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"/>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-700 truncate">{r.business_name}</p>
                          <p className="text-slate-400 truncate">{r.address}</p>
                        </div>
                        {r.source_link && r.source_link !== 'Not Available' && (
                          <a href={r.source_link} target="_blank" rel="noopener noreferrer"
                            className="text-indigo-500 hover:text-indigo-700 shrink-0">
                            <ExternalLink size={12}/>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* done actions */}
              {isDone && (
                <div className="flex items-center gap-3 pt-2">
                  <button onClick={reset}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm font-medium">
                    <Search size={14}/> New Search
                  </button>
                  <p className="text-xs text-slate-400">
                    {isError ? 'Scrape encountered an error.' : `${progress.found} leads scraped and saved to database.`}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
