import React, { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'
import {
  Rocket, RefreshCw, Download, Search, FilterX, ChevronLeft, ChevronRight,
  LayoutDashboard, Users, MapPin, Tag, Database, ShieldCheck, Globe,
  ExternalLink, X, Phone, Map, Building2, Link2, Loader2
} from 'lucide-react'
import LiveScraper from './LiveScraper'

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
const KEY = import.meta.env.VITE_API_KEY || 'honeybee_secure_token_2024'
const api = axios.create({ baseURL: API, headers: { 'X-API-Key': KEY } })

const BAR_COLORS = ['#4648d4','#006c49','#ba1a1a','#505f76','#00885d','#6063ee']
const PIE_COLORS = ['#6063ee','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4']
const STATUSES = ['New','Contacted','Follow Up','Qualified','Not Interested','Converted']
const ST_CLR = {
  'New':'bg-blue-50 text-blue-700','Contacted':'bg-amber-50 text-amber-700',
  'Follow Up':'bg-purple-50 text-purple-700','Qualified':'bg-emerald-50 text-emerald-700',
  'Not Interested':'bg-slate-100 text-slate-500','Converted':'bg-green-50 text-green-700'
}

function App() {
  const [stats, setStats] = useState({ total_listings:0, city_stats:[], category_stats:[], source_stats:[] })
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [isScraping, setIsScraping] = useState(false)
  const [selectedLead, setSelectedLead] = useState(null)
  const sentinelRef = useRef(null)
  const perPage = 30

  useEffect(() => { fetchStats() }, [])

  // fetch leads whenever page or filters change
  useEffect(() => {
    let cancelled = false
    async function load() {
      const first = page === 0
      if (first) setLoading(true); else setLoadingMore(true)
      try {
        const params = { skip: page * perPage, limit: perPage }
        if (search) params.search = search
        if (category) params.category = category
        if (city) params.city = city
        if (statusFilter) params.status = statusFilter
        const { data } = await api.get('/listings', { params })
        if (!cancelled) {
          setLeads(prev => first ? data : [...prev, ...data])
          setHasMore(data.length === perPage)
        }
      } catch (e) { console.error(e) }
      finally { if (!cancelled) { setLoading(false); setLoadingMore(false) } }
    }
    load()
    return () => { cancelled = true }
  }, [page, search, category, city, statusFilter])

  // infinite scroll observer
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && hasMore && !loadingMore && !loading) setPage(p => p + 1)
    }, { rootMargin: '300px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [hasMore, loadingMore, loading])

  async function fetchStats() {
    try { const { data } = await api.get('/stats/all'); setStats(data) } catch(e) { console.error(e) }
  }

  async function handleScrape() {
    setIsScraping(true)
    try { await api.post('/scrape'); alert('Scraper started!'); fetchStats() }
    catch { alert('Could not start scraper') }
    finally { setIsScraping(false) }
  }

  async function handleSync() {
    try {
      const { data } = await api.post('/sync-cache')
      alert(`Synced! ${data.inserted} new, ${data.skipped} skipped`)
      fetchStats(); resetLeads()
    } catch { alert('Sync failed') }
  }

  async function updateStatus(id, newStatus) {
    try {
      await api.patch(`/listings/${id}/status`, { status: newStatus })
      setLeads(prev => prev.map(l => l.id === id ? { ...l, status: newStatus } : l))
      if (selectedLead?.id === id) setSelectedLead(prev => ({ ...prev, status: newStatus }))
    } catch { console.error('status update failed') }
  }

  function resetLeads() { setLeads([]); setPage(0); setHasMore(true) }
  function clearFilters() { setSearch(''); setCategory(''); setCity(''); setStatusFilter(''); resetLeads() }
  function applyFilter(setter, val) { setter(val); setLeads([]); setPage(0); setHasMore(true) }

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') setSelectedLead(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const topCities = [...stats.city_stats].sort((a,b) => b.count-a.count).slice(0,8)
  const topCats = [...stats.category_stats].sort((a,b) => b.count-a.count).slice(0,6)

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-slate-900 pb-12">
      {selectedLead && <LeadDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} updateStatus={updateStatus} />}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-1.5 rounded-lg"><Database className="text-white" size={20}/></div>
            <span className="font-bold text-lg">Honeybee Dashboard</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full text-xs font-bold mr-4">
              <ShieldCheck size={14}/> Secured
            </div>
            <button onClick={handleScrape} disabled={isScraping}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium disabled:opacity-50">
              <Rocket size={16}/> {isScraping ? 'Scraping...' : 'Scrape Now'}
            </button>
            <button onClick={handleSync}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 text-sm font-medium">
              <RefreshCw size={16}/> Sync Cache
            </button>
            <a href={`${API}/export`}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:opacity-90 text-sm font-medium">
              <Download size={16}/> Export CSV
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs font-bold text-primary uppercase tracking-[0.15em] mb-2">Honeybee Assignment</p>
            <h1 className="text-3xl font-bold tracking-tight">Business Listings Dashboard</h1>
          </div>
          <div className="bg-white px-4 py-2 rounded-lg border border-slate-200 flex items-center gap-2 text-sm text-slate-600 shadow-sm">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"/>MySQL Connected
          </div>
        </div>

        {/* stat cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatCard title="Total Listings" value={stats.total_listings.toLocaleString()} icon={Users} colors="bg-indigo-50 text-indigo-600" desc="Records in listing_master"/>
          <StatCard title="Cities" value={stats.city_stats.length} icon={MapPin} colors="bg-emerald-50 text-emerald-600" desc="Geographic spread"/>
          <StatCard title="Categories" value={stats.category_stats.length} icon={Tag} colors="bg-amber-50 text-amber-600" desc="Industry types"/>
          <StatCard title="Sources" value={stats.source_stats.length} icon={LayoutDashboard} colors="bg-slate-100 text-slate-600" desc="Data origins"/>
        </div>

        <LiveScraper onComplete={() => { fetchStats(); resetLeads() }} />

        {/* charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
            <h3 className="font-bold text-lg mb-1">City-wise Business Count</h3>
            <p className="text-sm text-slate-400 mb-6">Top 8 cities by volume</p>
            <div className="flex-grow">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCities}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9"/>
                  <XAxis dataKey="city" axisLine={false} tickLine={false} tick={{fontSize:12,fill:'#64748b'}}/>
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize:12,fill:'#64748b'}}/>
                  <Tooltip contentStyle={{borderRadius:'8px',border:'none',boxShadow:'0 4px 6px -1px rgba(0,0,0,0.1)'}}/>
                  <Bar dataKey="count" fill="#4648d4" radius={[4,4,0,0]} barSize={40}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
              <h3 className="font-bold text-lg mb-1">Category Breakdown</h3>
              <p className="text-sm text-slate-400 mb-4">Top categories</p>
              <div className="flex-grow">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={topCats} innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="count" nameKey="category">
                      {topCats.map((_,i) => <Cell key={i} fill={BAR_COLORS[i%BAR_COLORS.length]}/>)}
                    </Pie><Tooltip/><Legend verticalAlign="bottom" height={36} wrapperStyle={{fontSize:'11px'}}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
              <h3 className="font-bold text-lg mb-1">Source Breakdown</h3>
              <p className="text-sm text-slate-400 mb-4">Where data came from</p>
              <div className="flex-grow">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.source_stats} outerRadius={70} dataKey="count" nameKey="source" label>
                      {stats.source_stats.map((_,i) => <Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]}/>)}
                    </Pie><Tooltip/><Legend verticalAlign="bottom" height={36} wrapperStyle={{fontSize:'11px'}}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* leads table with infinite scroll */}
        <div className="bg-white rounded-xl border border-slate-200 card-shadow overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h3 className="font-bold text-lg">All Listings</h3>
              <p className="text-sm text-slate-400">Click any row for details · Scroll for more · {leads.length} loaded</p>
            </div>
            <div className="flex flex-wrap gap-2 w-full md:w-auto">
              <div className="relative flex-grow md:flex-grow-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                <input type="text" placeholder="Search business..." value={search}
                  onChange={e => applyFilter(setSearch, e.target.value)}
                  className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none w-full"/>
              </div>
              <select value={category} onChange={e => applyFilter(setCategory, e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none">
                <option value="">All Categories</option>
                {stats.category_stats.map(s => <option key={s.category} value={s.category}>{s.category}</option>)}
              </select>
              <select value={city} onChange={e => applyFilter(setCity, e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none">
                <option value="">All Cities</option>
                {stats.city_stats.map(s => <option key={s.city} value={s.city}>{s.city}</option>)}
              </select>
              <select value={statusFilter} onChange={e => applyFilter(setStatusFilter, e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none">
                <option value="">All Statuses</option>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={clearFilters} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg" title="Clear filters">
                <FilterX size={20}/>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto custom-scrollbar">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-100 sticky top-0 z-10">
                <tr>
                  {['Business Name','Category','City','Phone','Address','Website','Source Link','Status'].map(h => (
                    <th key={h} className="px-5 py-3.5 text-[10px] font-bold text-slate-400 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan="8" className="px-6 py-12 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2"><RefreshCw size={16} className="animate-spin"/> Loading leads...</div>
                  </td></tr>
                ) : leads.length === 0 ? (
                  <tr><td colSpan="8" className="px-6 py-12 text-center text-slate-400">No listings found</td></tr>
                ) : leads.map((lead, i) => {
                  const hasSL = lead.source_link && lead.source_link !== 'Not Available'
                  const hasW = lead.website && lead.website !== 'Not Available'
                  const st = lead.status || 'New'
                  return (
                    <tr key={lead.id || i} className="hover:bg-indigo-50/40 transition-colors cursor-pointer group"
                      onClick={() => setSelectedLead(lead)}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <Building2 size={14} className="text-slate-300 shrink-0"/>
                          <span className="font-semibold text-slate-700 text-sm group-hover:text-primary transition-colors">{lead.business_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3"><span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-[11px] font-bold whitespace-nowrap">{lead.category}</span></td>
                      <td className="px-5 py-3 text-slate-600 text-sm whitespace-nowrap">{lead.city}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{lead.phone || 'N/A'}</td>
                      <td className="px-5 py-3 text-slate-500 text-xs max-w-[250px] truncate" title={lead.address}>{lead.address}</td>
                      <td className="px-5 py-3">
                        {hasW ? <a href={lead.website} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}
                          className="flex items-center gap-1 text-primary hover:underline text-xs font-medium"><Globe size={14}/> Visit</a>
                        : <span className="text-slate-300 text-[10px]">—</span>}
                      </td>
                      <td className="px-5 py-3">
                        {hasSL ? <a href={lead.source_link} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}
                          className="flex items-center gap-1 text-emerald-600 hover:underline text-xs font-medium"><ExternalLink size={14}/> Maps</a>
                        : <span className="text-slate-300 text-[10px]">—</span>}
                      </td>
                      <td className="px-5 py-3" onClick={e => e.stopPropagation()}>
                        <select value={st} onChange={e => updateStatus(lead.id, e.target.value)}
                          className={`px-2 py-1 rounded-full text-[11px] font-bold border-0 outline-none cursor-pointer ${ST_CLR[st] || 'bg-slate-100 text-slate-600'}`}>
                          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* infinite scroll sentinel */}
            <div ref={sentinelRef} className="px-6 py-4 text-center">
              {loadingMore && (
                <div className="flex items-center justify-center gap-2 text-slate-400 text-sm">
                  <Loader2 size={16} className="animate-spin"/> Loading more...
                </div>
              )}
              {!hasMore && leads.length > 0 && (
                <p className="text-xs text-slate-400">All {leads.length} listings loaded</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

function StatCard({ title, value, icon: Icon, colors, desc }) {
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow hover:border-primary/20 transition-all">
      <div className={`p-2 rounded-lg ${colors} w-fit mb-4`}><Icon size={20}/></div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{title}</p>
      <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
      <p className="text-xs text-slate-400 mt-2">{desc}</p>
    </div>
  )
}

function LeadDrawer({ lead, onClose, updateStatus }) {
  const hasW = lead.website && lead.website !== 'Not Available'
  const hasSL = lead.source_link && lead.source_link !== 'Not Available'
  const hasP = lead.phone && lead.phone !== 'Not Available' && lead.phone !== 'N/A'
  const st = lead.status || 'New'
  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-[60] backdrop-blur-sm" onClick={onClose}/>
      <div className="fixed right-0 top-0 h-full w-full max-w-lg bg-white z-[70] shadow-2xl overflow-y-auto animate-slide-in">
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center z-10">
          <h2 className="text-lg font-bold text-slate-800 truncate pr-4">{lead.business_name}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X size={20}/></button>
        </div>
        <div className="p-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold">{lead.category}</span>
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold">{lead.city}</span>
            <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">{lead.source}</span>
          </div>

          {/* status selector */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Lead Status</p>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map(s => (
                <button key={s} onClick={() => updateStatus(lead.id, s)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${s === st
                    ? (ST_CLR[s] || 'bg-slate-100 text-slate-600') + ' ring-2 ring-offset-1 ring-indigo-300'
                    : 'bg-white border-slate-200 text-slate-500 hover:border-indigo-200 hover:text-indigo-600'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <DRow icon={Map} label="Address" value={lead.address}/>
            <DRow icon={Phone} label="Phone" value={hasP ? lead.phone : 'Not Available'}/>
            <DRow icon={Globe} label="Website" value={hasW ? lead.website : 'Not Available'} href={hasW ? lead.website : null}/>
            <DRow icon={Link2} label="Source Link" value={hasSL ? 'View on Google Maps' : 'Not Available'} href={hasSL ? lead.source_link : null}/>
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
            {hasSL && <a href={lead.source_link} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg hover:opacity-90 text-sm font-medium">
              <ExternalLink size={16}/> Open in Google Maps</a>}
            {hasW && <a href={lead.website} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium">
              <Globe size={16}/> Visit Website</a>}
          </div>
        </div>
      </div>
    </>
  )
}

function DRow({ icon: Icon, label, value, href }) {
  return (
    <div className="flex gap-3">
      <div className="p-2 bg-slate-50 rounded-lg h-fit"><Icon size={16} className="text-slate-400"/></div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{label}</p>
        {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline break-all">{value}</a>
         : <p className="text-sm text-slate-700 break-all">{value}</p>}
      </div>
    </div>
  )
}

export default App
