import React, { useState, useEffect } from 'react'
import axios from 'axios'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'
import {
  Rocket, RefreshCw, Download, Search, FilterX,
  ChevronLeft, ChevronRight, LayoutDashboard, Users,
  MapPin, Tag, Database, ShieldCheck
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
const API_KEY = import.meta.env.VITE_API_KEY || 'honeybee_secure_token_2024'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'X-API-Key': API_KEY }
})

// colors for the bar charts and pie slices
const BAR_COLORS = ['#4648d4', '#006c49', '#ba1a1a', '#505f76', '#00885d', '#6063ee']
const PIE_COLORS = ['#6063ee', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

function App() {
  const [stats, setStats] = useState({
    total_listings: 0, city_stats: [], category_stats: [], source_stats: []
  })
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [isScraping, setIsScraping] = useState(false)

  const perPage = 10

  // reload data whenever filters or page changes
  useEffect(() => {
    fetchStats()
    fetchLeads()
  }, [page, search, category, city])

  async function fetchStats() {
    try {
      const { data } = await api.get('/stats/all')
      setStats(data)
    } catch (err) {
      console.error('stats fetch failed:', err)
    }
  }

  async function fetchLeads() {
    try {
      const params = { skip: page * perPage, limit: perPage }
      if (search) params.search = search
      if (category) params.category = category
      if (city) params.city = city

      const { data } = await api.get('/listings', { params })
      setLeads(data)
      setLoading(false)
    } catch (err) {
      console.error('leads fetch failed:', err)
    }
  }

  async function handleScrape() {
    setIsScraping(true)
    try {
      await api.post('/scrape')
      alert('Scraper started in background!')
      fetchStats()
    } catch {
      alert('Could not start scraper — check backend')
    } finally {
      setIsScraping(false)
    }
  }

  async function handleSync() {
    try {
      const { data } = await api.post('/sync-cache')
      alert(`Synced! ${data.inserted} new, ${data.skipped} duplicates skipped`)
      fetchStats()
      fetchLeads()
    } catch {
      alert('Sync failed — is the backend running?')
    }
  }

  function clearFilters() {
    setSearch('')
    setCategory('')
    setCity('')
    setPage(0)
  }

  // little stat card component
  function StatCard({ title, value, icon: Icon, colors, desc }) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow hover:border-primary/20 transition-all">
        <div className={`p-2 rounded-lg ${colors} w-fit mb-4`}>
          <Icon size={20} />
        </div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{title}</p>
        <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
        <p className="text-xs text-slate-400 mt-2">{desc}</p>
      </div>
    )
  }

  // sort helpers for charts
  const topCities = [...stats.city_stats].sort((a, b) => b.count - a.count).slice(0, 8)
  const topCategories = [...stats.category_stats].sort((a, b) => b.count - a.count).slice(0, 6)

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-slate-900 pb-12">
      {/* top bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-1.5 rounded-lg">
              <Database className="text-white" size={20} />
            </div>
            <span className="font-bold text-lg">Honeybee Dashboard</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full text-xs font-bold mr-4">
              <ShieldCheck size={14} /> Secured
            </div>
            <button onClick={handleScrape} disabled={isScraping}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all text-sm font-medium disabled:opacity-50">
              <Rocket size={16} /> {isScraping ? 'Scraping...' : 'Scrape Now'}
            </button>
            <button onClick={handleSync}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-all text-sm font-medium">
              <RefreshCw size={16} /> Sync Cache
            </button>
            <a href={`${API_URL}/export`}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:opacity-90 transition-all text-sm font-medium">
              <Download size={16} /> Export CSV
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
        {/* page header */}
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs font-bold text-primary uppercase tracking-[0.15em] mb-2">Honeybee Assignment</p>
            <h1 className="text-3xl font-bold tracking-tight">Business Listings Dashboard</h1>
          </div>
          <div className="bg-white px-4 py-2 rounded-lg border border-slate-200 flex items-center gap-2 text-sm text-slate-600 shadow-sm">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            MySQL Connected
          </div>
        </div>

        {/* stat cards row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatCard title="Total Listings" value={stats.total_listings.toLocaleString()} icon={Users}
            colors="bg-indigo-50 text-indigo-600" desc="Records in listing_master" />
          <StatCard title="Cities" value={stats.city_stats.length} icon={MapPin}
            colors="bg-emerald-50 text-emerald-600" desc="Geographic spread" />
          <StatCard title="Categories" value={stats.category_stats.length} icon={Tag}
            colors="bg-amber-50 text-amber-600" desc="Industry types" />
          <StatCard title="Sources" value={stats.source_stats.length} icon={LayoutDashboard}
            colors="bg-slate-100 text-slate-600" desc="Data origins" />
        </div>

        {/* charts section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* city bar chart */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
            <h3 className="font-bold text-lg mb-1">City-wise Business Count</h3>
            <p className="text-sm text-slate-400 mb-6">Top 8 cities by volume</p>
            <div className="flex-grow">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCities}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="city" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="count" fill="#4648d4" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* category pie */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
              <h3 className="font-bold text-lg mb-1">Category Breakdown</h3>
              <p className="text-sm text-slate-400 mb-4">Top categories</p>
              <div className="flex-grow">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={topCategories}
                      innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="count" nameKey="category">
                      {topCategories.map((_, i) => (
                        <Cell key={`cat-${i}`} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* source pie */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 card-shadow h-[400px] flex flex-col">
              <h3 className="font-bold text-lg mb-1">Source Breakdown</h3>
              <p className="text-sm text-slate-400 mb-4">Where data came from</p>
              <div className="flex-grow">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.source_stats} outerRadius={70} dataKey="count" nameKey="source" label>
                      {stats.source_stats.map((_, i) => (
                        <Cell key={`src-${i}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* listings table */}
        <div className="bg-white rounded-xl border border-slate-200 card-shadow overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h3 className="font-bold text-lg">All Listings</h3>
              <p className="text-sm text-slate-400">Browse and filter business records</p>
            </div>

            <div className="flex flex-wrap gap-2 w-full md:w-auto">
              <div className="relative flex-grow md:flex-grow-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input type="text" placeholder="Search business..." value={search}
                  onChange={e => { setSearch(e.target.value); setPage(0) }}
                  className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none w-full" />
              </div>
              <select value={category} onChange={e => { setCategory(e.target.value); setPage(0) }}
                className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none">
                <option value="">All Categories</option>
                {stats.category_stats.map(s => <option key={s.category} value={s.category}>{s.category}</option>)}
              </select>
              <select value={city} onChange={e => { setCity(e.target.value); setPage(0) }}
                className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none">
                <option value="">All Cities</option>
                {stats.city_stats.map(s => <option key={s.city} value={s.city}>{s.city}</option>)}
              </select>
              <button onClick={clearFilters} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg" title="Clear filters">
                <FilterX size={20} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  {['Business Name', 'Category', 'City', 'Source', 'Phone', 'Address'].map(h => (
                    <th key={h} className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((lead, i) => (
                  <tr key={lead.id || i} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-700">{lead.business_name}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-[11px] font-bold">{lead.category}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{lead.city}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-medium">{lead.source}</span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">{lead.phone || 'N/A'}</td>
                    <td className="px-6 py-4 text-slate-500 text-xs max-w-[300px] leading-relaxed" title={lead.address}>{lead.address}</td>
                  </tr>
                ))}
                {leads.length === 0 && !loading && (
                  <tr><td colSpan="6" className="px-6 py-12 text-center text-slate-400">No listings found</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* pagination */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
            <p className="text-sm text-slate-500">
              Showing {leads.length > 0 ? page * perPage + 1 : 0}–{page * perPage + leads.length} of {stats.total_listings}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
                className="p-1.5 border border-slate-200 rounded hover:bg-white disabled:opacity-30">
                <ChevronLeft size={20} />
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={(page + 1) * perPage >= stats.total_listings}
                className="p-1.5 border border-slate-200 rounded hover:bg-white disabled:opacity-30">
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
