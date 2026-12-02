import { useEffect, useState } from 'react'
import { Activity, AlertCircle, Check, CircleHelp, Plus, RotateCw, Server, ShieldAlert, X } from 'lucide-react'

type Device = {
  device_id: string
  name: string
  device_type: string
  ip_address: string
  status: 'online' | 'offline'
}

type LoadState = 'loading' | 'ready' | 'error'

function App() {
  const [devices, setDevices] = useState<Device[]>([])
  const [fullDevices, setFullDevices] = useState<Device[]>([])
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [deviceTypeFilter, setDeviceTypeFilter] = useState('')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formMessage, setFormMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [form, setForm] = useState({
    name: '',
    device_type: 'router',
    ip_address: '',
    status: 'online',
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadDevices() {
      setLoadState('loading')
      setErrorMessage('')
      try {
        const fullResponse = await fetch('/devices', { signal: controller.signal })
        if (!fullResponse.ok) throw new Error(`The inventory service returned HTTP ${fullResponse.status}.`)
        const fullRecords: unknown = await fullResponse.json()
        if (!Array.isArray(fullRecords)) throw new Error('The inventory service returned an unexpected response.')
        setFullDevices(fullRecords as Device[])

        const params = new URLSearchParams()
        if (search.trim()) params.set('search', search.trim())
        if (statusFilter) params.set('status', statusFilter)
        if (deviceTypeFilter) params.set('device_type', deviceTypeFilter)
        const filteredResponse = await fetch(`/devices${params.size ? `?${params.toString()}` : ''}`, { signal: controller.signal })
        if (!filteredResponse.ok) throw new Error(`The inventory service returned HTTP ${filteredResponse.status}.`)
        const records: unknown = await filteredResponse.json()
        if (!Array.isArray(records)) throw new Error('The inventory service returned an unexpected response.')
        setDevices(records as Device[])
        setLoadState('ready')
      } catch (error) {
        if (controller.signal.aborted) return
        setErrorMessage(error instanceof Error ? error.message : 'Unable to load devices.')
        setLoadState('error')
      }
    }

    const timeout = window.setTimeout(() => void loadDevices(), search ? 250 : 0)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [refreshKey, search, statusFilter, deviceTypeFilter])

  const onlineCount = fullDevices.filter((device) => device.status === 'online').length
  const offlineCount = fullDevices.filter((device) => device.status === 'offline').length

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setDeviceTypeFilter('')
  }

  async function submitDevice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormMessage('')
    setSuccessMessage('')
    if (!form.name.trim() || !form.ip_address.trim()) {
      setFormMessage('Device name and IP address are required.')
      return
    }
    setIsSubmitting(true)
    try {
      const response = await fetch('/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          device_type: form.device_type,
          ip_address: form.ip_address.trim(),
          status: form.status,
        }),
      })
      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null)
        const detail = data && typeof data === 'object' && 'detail' in data ? String(data.detail) : ''
        throw new Error(detail || `Registration failed with HTTP ${response.status}.`)
      }
      setSuccessMessage('Device registered successfully.')
      setForm({ name: '', device_type: 'router', ip_address: '', status: 'online' })
      setIsAddOpen(false)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setFormMessage(error instanceof Error ? error.message : 'Unable to register the device.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#main" aria-label="NetPulse home">
          <span className="brand-mark" aria-hidden="true"><Activity size={19} strokeWidth={2.2} /></span>
          <span>netpulse</span>
        </a>
        <div className="topbar-meta"><span className="live-dot" /> Network operations</div>
      </header>

      <main id="main" className="dashboard">
        <div className="page-heading">
          <div>
            <p className="eyebrow">INVENTORY / OVERVIEW</p>
            <h1>Device inventory</h1>
            <p className="page-subtitle">A current view of the network, at a glance.</p>
          </div>
          <div className="heading-actions">
            <button className="add-button" type="button" onClick={() => { setFormMessage(''); setIsAddOpen(true) }}>
              <Plus size={16} aria-hidden="true" /><span>Add Device</span>
            </button>
            <button className="refresh-button" type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loadState === 'loading'} aria-label="Refresh device inventory">
              <RotateCw size={16} aria-hidden="true" className={loadState === 'loading' ? 'spin' : ''} /><span>Refresh</span>
            </button>
          </div>
        </div>

        {successMessage && <div className="success-banner" role="status"><Check size={16} />{successMessage}</div>}

        <section className="metrics" aria-label="Device summary">
          <article className="metric metric-total">
            <div className="metric-top"><span>Total devices</span><Server size={18} aria-hidden="true" /></div>
            <strong>{loadState === 'ready' ? fullDevices.length : '—'}</strong>
            <span className="metric-caption">Registered in inventory</span>
          </article>
          <article className="metric metric-online">
            <div className="metric-top"><span>Online</span><Check size={18} aria-hidden="true" /></div>
            <strong>{loadState === 'ready' ? onlineCount : '—'}</strong>
            <span className="metric-caption">Reporting healthy</span>
          </article>
          <article className="metric metric-offline">
            <div className="metric-top"><span>Offline</span><ShieldAlert size={18} aria-hidden="true" /></div>
            <strong>{loadState === 'ready' ? offlineCount : '—'}</strong>
            <span className="metric-caption">Require attention</span>
          </article>
        </section>

        <section className="inventory-section" aria-labelledby="inventory-title">
          <div className="section-heading">
            <div><h2 id="inventory-title">All devices</h2><p>{loadState === 'ready' ? `${devices.length} matching devices` : 'Live inventory records'}</p></div>
            <span className="table-status"><span className="live-dot" /> LIVE DATA</span>
          </div>

          <div className="filter-bar" aria-label="Inventory filters">
            <label className="search-field"><span>Search</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or IP address" /></label>
            <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All</option><option value="online">Online</option><option value="offline">Offline</option></select></label>
            <label><span>Device Type</span><select value={deviceTypeFilter} onChange={(event) => setDeviceTypeFilter(event.target.value)}><option value="">All</option><option value="router">Router</option><option value="switch">Switch</option><option value="server">Server</option></select></label>
            <button type="button" className="clear-button" onClick={clearFilters} disabled={!search && !statusFilter && !deviceTypeFilter}>Clear Filters</button>
          </div>

          {loadState === 'loading' && <div className="state-panel" role="status"><span className="loader" />Loading device inventory…</div>}
          {loadState === 'error' && (
            <div className="state-panel state-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><div><strong>Couldn’t load the inventory</strong><p>{errorMessage}</p></div><button type="button" className="text-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>
          )}
          {loadState === 'ready' && devices.length === 0 && <div className="state-panel state-empty" role="status"><CircleHelp size={20} aria-hidden="true" />No devices match the selected filters.</div>}
          {loadState === 'ready' && devices.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead><tr><th scope="col">Device ID</th><th scope="col">Name</th><th scope="col">Type</th><th scope="col">IP address</th><th scope="col">Status</th></tr></thead>
                <tbody>{devices.map((device) => <tr key={device.device_id}><td className="device-id">{device.device_id}</td><td className="device-name">{device.name}</td><td><span className="type-label">{device.device_type}</span></td><td className="ip-address">{device.ip_address}</td><td><span className={`status-badge status-${device.status}`}><span />{device.status}</span></td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="page-footer"><span>NETPULSE / NETWORK INVENTORY</span><span>Connected to local API</span></footer>
      </main>

      {isAddOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) setIsAddOpen(false)
        }}>
          <section className="device-modal" role="dialog" aria-modal="true" aria-labelledby="add-device-title">
            <div className="modal-heading">
              <div><p className="eyebrow">DEVICE REGISTRATION</p><h2 id="add-device-title">Add Device</h2></div>
              <button type="button" className="icon-button" onClick={() => setIsAddOpen(false)} disabled={isSubmitting} aria-label="Close add device form"><X size={18} /></button>
            </div>
            <form onSubmit={submitDevice}>
              <label><span>Device name</span><input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Chennai-Edge-Router" /></label>
              <label><span>Device type</span><select value={form.device_type} onChange={(event) => setForm({ ...form, device_type: event.target.value })}><option value="router">Router</option><option value="switch">Switch</option><option value="server">Server</option></select></label>
              <label><span>IP address</span><input required value={form.ip_address} onChange={(event) => setForm({ ...form, ip_address: event.target.value })} placeholder="192.168.80.10" /></label>
              <label><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="online">Online</option><option value="offline">Offline</option></select></label>
              {formMessage && <div className="form-error" role="alert"><AlertCircle size={16} />{formMessage}</div>}
              <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setIsAddOpen(false)} disabled={isSubmitting}>Cancel</button><button type="submit" className="submit-button" disabled={isSubmitting}>{isSubmitting ? 'Registering…' : 'Register Device'}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
