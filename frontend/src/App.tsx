import React, { useCallback, useMemo, useState } from 'react'
import { SearchInput } from './components/SearchInput'
import { ResultsTable } from './components/ResultsTable'
import { DownloadActions } from './components/DownloadActions'
import { SearchSummary } from './components/SearchSummary'
import { AdvancedOptions } from './components/AdvancedOptions'
import Header from './components/Header'

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL ?? 'http://localhost:8000'
const CSV_HEADER = 'Brand,Location Name,Full Address'

type LocationCategory = 'primary' | 'competitor' | 'additional'

const CATEGORY_LABELS: Record<LocationCategory, string> = {
  primary: 'Primary brand',
  competitor: 'Competitors',
  additional: 'Other brands',
}

const CATEGORY_ORDER: LocationCategory[] = ['primary', 'competitor', 'additional']

type StatusTone = 'default' | 'success' | 'error'

interface StatusUpdate {
  id: number
  message: string
  tone: StatusTone
  timestamp: string
}

const STATUS_THEMES: Record<StatusTone, { border: string; background: string; text: string }> = {
  default: {
    border: '#fbb832',
    background: '#fff8ee',
    text: '#000000',
  },
  success: {
    border: '#059669',
    background: '#ecfdf5',
    text: '#065f46',
  },
  error: {
    border: '#dc2626',
    background: '#fef2f2',
    text: '#7f1d1d',
  },
}

const DEFAULT_BRAND_FILTER_STATE: Record<LocationCategory, boolean> = {
  primary: true,
  competitor: true,
  additional: true,
}

export interface LocationData {
  brand: string
  locationName: string
  fullAddress: string
  notFound?: boolean
  category: LocationCategory
}

export interface SearchResult {
  location: string
  primaryBrand: string
  competitors: string[]
  locations: LocationData[]
  csv: string
}

type WorkflowStatus = 'pending_approval' | 'completed'

interface PendingApprovalPayload {
  type: 'lookup'
  message: string
  location: string
  company: string
  competitors: string[]
}

interface WorkflowResponse {
  status: WorkflowStatus
  csv: string | null
  location: string
  company: string
  competitors: string[]
  pending_approval?: PendingApprovalPayload | null
}

const normaliseValue = (value: string | undefined) =>
  (value ?? '').replace(/^"|"$/g, '').trim()

const splitCsvLine = (line: string) =>
  line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(normaliseValue)

const parseCsvLocations = (
  csv: string,
  primaryBrand: string,
  competitorBrands: string[],
): LocationData[] => {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (!lines.length) {
    return []
  }

  const [header, ...rows] = lines
  if (header.replace(/\s+/g, '').toLowerCase() !== CSV_HEADER.replace(/\s+/g, '').toLowerCase()) {
    throw new Error('Unexpected CSV header format from server response.')
  }

  const locations: LocationData[] = []
  const primaryKey = primaryBrand.trim().toLowerCase()
  const competitorKeys = new Set(
    competitorBrands.map((name) => name.trim().toLowerCase()).filter(Boolean),
  )

  rows.forEach((row) => {
    const columns = splitCsvLine(row)
    if (!columns.length) {
      return
    }
    const [brand, locationNameRaw = '', ...addressParts] = columns
    const brandName = brand.trim()
    if (!brandName) {
      return
    }

    const trimmedLocation = locationNameRaw.trim()
    const trimmedAddress = addressParts.map((part) => part.trim()).join(', ')
    const lowerName = trimmedLocation.toLowerCase()
    const lowerAddress = trimmedAddress.toLowerCase()
    const notFound =
      lowerName === 'not found' && (lowerAddress === 'not found' || lowerAddress === '')

    const locationName = trimmedLocation || (notFound ? 'Not Found' : 'Not provided')
    const fullAddress = trimmedAddress || (notFound ? 'Not Found' : 'Not provided')

    let category: LocationCategory = 'additional'
    const brandKey = brandName.toLowerCase()
    if (primaryKey && brandKey === primaryKey) {
      category = 'primary'
    } else if (competitorKeys.has(brandKey)) {
      category = 'competitor'
    }

    locations.push({
      brand: brandName,
      locationName,
      fullAddress,
      notFound,
      category,
    })
  })

  return locations
}

const buildPrompt = (
  basePrompt: string,
  options: {
    brands: string[]
    includeRetailers: boolean
    coverageLevel: 'standard' | 'exhaustive'
  },
) => {
  const details: string[] = []
  if (options.brands.length) {
    details.push(`Additional brands to include: ${options.brands.join(', ')}.`)
  }
  if (options.includeRetailers) {
    details.push('Please include authorised retailers and kiosks if available.')
  }
  if (options.coverageLevel === 'exhaustive') {
    details.push('Prioritise exhaustive coverage of all known locations.')
  }
  const suffix = details.length ? ` ${details.join(' ')}` : ''
  return `${basePrompt.trim()}${suffix}`.trim()
}

export function App() {
  const [prompt, setPrompt] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<SearchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [advancedOptions, setAdvancedOptions] = useState({
    brands: [] as string[],
    includeRetailers: false,
    coverageLevel: 'standard' as 'standard' | 'exhaustive',
  })
  const [activeBrandTypes, setActiveBrandTypes] = useState<Record<LocationCategory, boolean>>({
    ...DEFAULT_BRAND_FILTER_STATE,
  })
  const [statusUpdates, setStatusUpdates] = useState<StatusUpdate[]>([])
  const [pendingApproval, setPendingApproval] = useState<PendingApprovalPayload | null>(null)
  const [availableCompetitors, setAvailableCompetitors] = useState<string[]>([])
  const [selectedCompetitors, setSelectedCompetitors] = useState<Record<string, boolean>>({})

  const appendStatus = useCallback((message: string, tone: StatusTone = 'default') => {
    setStatusUpdates((prev) => {
      const timestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
      const next = [
        ...prev,
        {
          id: Date.now() + Math.random(),
          message,
          tone,
          timestamp,
        },
      ]
      return next.length > 4 ? next.slice(next.length - 4) : next
    })
  }, [])

  const finalizeWorkflow = useCallback(
    (payload: WorkflowResponse, trimmedPrompt: string) => {
      if (!payload.csv) {
        throw new Error('Workflow response did not include CSV data.')
      }

      const companyName = payload.company?.trim() ?? ''
      const companyKey = companyName.toLowerCase()
      const uniqueCompetitors: string[] = []
      const seenCompetitors = new Set<string>()
      for (const rawName of payload.competitors ?? []) {
        const competitorName = rawName.trim()
        if (!competitorName) {
          continue
        }
        const key = competitorName.toLowerCase()
        if (key === companyKey || seenCompetitors.has(key)) {
          continue
        }
        seenCompetitors.add(key)
        uniqueCompetitors.push(competitorName)
      }

      appendStatus('Processing location data...', 'default')
      const locations = parseCsvLocations(payload.csv, companyName, uniqueCompetitors)

      setPendingApproval(null)
      setAvailableCompetitors([])
      setSelectedCompetitors({})
      setActiveBrandTypes({ ...DEFAULT_BRAND_FILTER_STATE })

      setResult({
        location: payload.location?.trim() || trimmedPrompt,
        primaryBrand: companyName || trimmedPrompt,
        competitors: uniqueCompetitors,
        locations,
        csv: payload.csv,
      })

      const validLocationCount = locations.filter((location) => !location.notFound).length
      appendStatus(
        validLocationCount
          ? `Found ${validLocationCount} verified locations across ${locations.length} total entries.`
          : 'No verified locations were returned. Check competitors and try again.',
        validLocationCount ? 'success' : 'default',
      )
    },
    [appendStatus],
  )

  const filteredLocations = useMemo(() => {
    if (!result) {
      return []
    }
    return result.locations.filter((location) => activeBrandTypes[location.category])
  }, [result, activeBrandTypes])

  const categoryCounts = useMemo(() => {
    if (!result) {
      return { primary: 0, competitor: 0, additional: 0 } as Record<LocationCategory, number>
    }
    return result.locations.reduce(
      (acc, location) => {
        acc[location.category] += 1
        return acc
      },
      { primary: 0, competitor: 0, additional: 0 } as Record<LocationCategory, number>,
    )
  }, [result])

  const visibleCounts = useMemo(() => {
    const total = result?.locations.length ?? 0
    const visible = filteredLocations.length
    const verifiedVisible = filteredLocations.filter((location) => !location.notFound).length
    const verifiedTotal = result
      ? result.locations.filter((location) => !location.notFound).length
      : 0
    return {
      total,
      visible,
      verifiedVisible,
      verifiedTotal,
    }
  }, [filteredLocations, result])

  const toggleBrandType = (category: LocationCategory) => {
    setActiveBrandTypes((prev) => ({
      ...prev,
      [category]: !prev[category],
    }))
  }

  const toggleCompetitorSelection = (name: string) => {
    setSelectedCompetitors((prev) => ({
      ...prev,
      [name]: !prev[name],
    }))
  }

  const setAllCompetitorsChecked = (checked: boolean) => {
    setSelectedCompetitors(
      availableCompetitors.reduce((acc, competitor) => {
        acc[competitor] = checked
        return acc
      }, {} as Record<string, boolean>),
    )
  }

  const selectedCompetitorList = useMemo(
    () => availableCompetitors.filter((name) => selectedCompetitors[name]),
    [availableCompetitors, selectedCompetitors],
  )

  const handleApproveLookup = useCallback(async () => {
    if (!pendingApproval) {
      return
    }
    const trimmedPrompt = prompt.trim()
    if (!trimmedPrompt) {
      setError('Please enter a company and location before approving the lookup.')
      return
    }
    setIsLoading(true)
    setError(null)
    appendStatus('Lookup approved. Starting location search...', 'default')
    try {
      const response = await fetch(`${API_BASE_URL}/api/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: buildPrompt(trimmedPrompt, advancedOptions),
          approveLookup: true,
          selectedCompetitors: selectedCompetitorList,
        }),
      })

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => null)
        const serverMessage =
          errorPayload?.detail ??
          errorPayload?.message ??
          `Request failed with status ${response.status}`
        throw new Error(typeof serverMessage === 'string' ? serverMessage : 'Request failed.')
      }

      appendStatus('Received response from Atlas Retriever.', 'default')
      const payload: WorkflowResponse = await response.json()
      if (payload.status !== 'completed') {
        throw new Error('Workflow did not complete after approval.')
      }
      finalizeWorkflow(payload, trimmedPrompt)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while contacting the server.'
      setError(message)
      appendStatus(`Search failed: ${message}`, 'error')
    } finally {
      setIsLoading(false)
    }
  }, [
    pendingApproval,
    prompt,
    advancedOptions,
    selectedCompetitorList,
    finalizeWorkflow,
    appendStatus,
  ])
  const handleSearch = async () => {
    const trimmedPrompt = prompt.trim()
    if (!trimmedPrompt) {
      setError('Please enter a company and location, e.g., "Nike in Austin, TX" or "Nike in Texas".')
      return
    }
    setIsLoading(true)
    setError(null)
    setResult(null)
    setPendingApproval(null)
    setAvailableCompetitors([])
    setSelectedCompetitors({})
    setActiveBrandTypes({ ...DEFAULT_BRAND_FILTER_STATE })
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setStatusUpdates([
      {
        id: Date.now(),
        message: `Searching for "${trimmedPrompt}"...`,
        tone: 'default',
        timestamp,
      },
    ])
    try {
      appendStatus('Sending request to Atlas Retriever...', 'default')
      const response = await fetch(`${API_BASE_URL}/api/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: buildPrompt(trimmedPrompt, advancedOptions),
        }),
      })

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => null)
        const serverMessage =
          errorPayload?.detail ??
          errorPayload?.message ??
          `Request failed with status ${response.status}`
        throw new Error(typeof serverMessage === 'string' ? serverMessage : 'Request failed.')
      }

      appendStatus('Received response from Atlas Retriever.', 'default')
      const payload: WorkflowResponse = await response.json()

      if (payload.status === 'pending_approval') {
        const baseCompetitors =
          payload.pending_approval?.competitors ?? payload.competitors ?? []
        const dedupedCompetitors = Array.from(
          new Set(
            [...baseCompetitors, ...advancedOptions.brands]
              .map((name) => name.trim())
              .filter(Boolean),
          ),
        )
        const pendingPayload: PendingApprovalPayload = payload.pending_approval
          ? {
              ...payload.pending_approval,
              location: payload.pending_approval.location ?? payload.location,
              competitors: dedupedCompetitors,
            }
          : {
              type: 'lookup',
              message: 'Confirm the brands to include before running the location lookup.',
              location: payload.location,
              company: payload.company,
              competitors: dedupedCompetitors,
            }

        setPendingApproval(pendingPayload)
        setAvailableCompetitors(dedupedCompetitors)
        setSelectedCompetitors(
          dedupedCompetitors.reduce((acc, name) => {
            acc[name] = true
            return acc
          }, {} as Record<string, boolean>),
        )
        appendStatus('Awaiting your approval to start the location lookup.', 'default')
        return
      }

      if (payload.status !== 'completed') {
        throw new Error('Workflow returned an unexpected status.')
      }

      finalizeWorkflow(payload, trimmedPrompt)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while contacting the server.'
      setError(message)
      setResult(null)
      appendStatus(`Search failed: ${message}`, 'error')
    } finally {
      setIsLoading(false)
    }
  }
  const handleReset = () => {
    setPrompt('')
    setResult(null)
    setError(null)
    setShowAdvanced(false)
    setActiveBrandTypes({ ...DEFAULT_BRAND_FILTER_STATE })
    setPendingApproval(null)
    setAvailableCompetitors([])
    setSelectedCompetitors({})
    setStatusUpdates([])
  }
  return (
    <div
      className="w-full min-h-screen barkley-font"
      style={{
        backgroundColor: '#fff8ee',
      }}
    >
      <Header />
      <div className="mx-auto w-full px-6 py-8 lg:px-12 max-w-none">
        <div className="mb-8">
          <h1
            className="text-3xl font-bold mb-2"
            style={{
              color: '#000000',
            }}
          >
            Satellite
          </h1>
          <p
            className="text-base"
            style={{
              color: '#000000',
              opacity: 0.6,
            }}
          >
            Search and analyze retail locations by brand and location
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,460px),minmax(0,1fr)] xl:grid-cols-[minmax(0,520px),minmax(0,1fr)]">
          <div className="space-y-6">
            <div
              className="bg-white rounded-lg shadow-sm border p-6"
              style={{
                borderColor: '#fbb832',
              }}
            >
              <SearchInput
                prompt={prompt}
                setPrompt={setPrompt}
                isLoading={isLoading}
                onSearch={handleSearch}
                onReset={handleReset}
                hasResults={!!result}
              />
              {error && (
                <div
                  className="mt-4 p-4 rounded-lg border"
                  style={{
                    backgroundColor: '#fff8ee',
                    borderColor: '#fbb832',
                  }}
                  role="alert"
                >
                  <p
                    className="text-sm font-medium"
                    style={{
                      color: '#000000',
                    }}
                  >
                    {error}
                  </p>
                </div>
              )}
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="mt-4 text-sm font-medium hover:opacity-70 transition-opacity"
                style={{
                  color: '#000000',
                }}
              >
                {showAdvanced ? '-' : '+'} {showAdvanced ? 'Hide' : 'Show'} Advanced Options
              </button>
              {showAdvanced && (
                <AdvancedOptions
                  options={advancedOptions}
                  setOptions={setAdvancedOptions}
                />
              )}
            </div>
            {pendingApproval && (
              <div
                className="bg-white rounded-lg shadow-sm border p-6 space-y-4"
                style={{
                  borderColor: '#fbb832',
                }}
              >
                <div>
                  <h3
                    className="text-sm font-semibold mb-1"
                    style={{
                      color: '#000000',
                    }}
                  >
                    Approval required
                  </h3>
                  <p
                    className="text-sm"
                    style={{
                      color: '#000000',
                      opacity: 0.8,
                    }}
                  >
                    {pendingApproval.message}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs uppercase tracking-wide">
                    <span
                      style={{
                        color: '#000000',
                        opacity: 0.7,
                      }}
                    >
                      Location:{' '}
                      <span className="font-semibold normal-case">
                        {pendingApproval.location}
                      </span>
                    </span>
                    <span
                      style={{
                        color: '#000000',
                        opacity: 0.7,
                      }}
                    >
                      Primary brand:{' '}
                      <span className="font-semibold normal-case">{pendingApproval.company}</span>
                    </span>
                  </div>
                </div>
                <div className="space-y-3">
                  <p
                    className="text-sm"
                    style={{
                      color: '#000000',
                      opacity: 0.8,
                    }}
                  >
                    Choose the competitors to include in this lookup. The primary brand is always
                    included.
                  </p>
                  {availableCompetitors.length > 0 ? (
                    <>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setAllCompetitorsChecked(true)}
                          className="px-3 py-1 border rounded-full font-medium transition-opacity hover:opacity-80"
                          style={{
                            borderColor: '#fbb832',
                            color: '#000000',
                          }}
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          onClick={() => setAllCompetitorsChecked(false)}
                          className="px-3 py-1 border rounded-full font-medium transition-opacity hover:opacity-80"
                          style={{
                            borderColor: '#fbb832',
                            color: '#000000',
                          }}
                        >
                          Clear all
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {availableCompetitors.map((competitor) => (
                          <label
                            key={competitor}
                            className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                            style={{
                              borderColor: '#fbb832',
                              color: '#000000',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedCompetitors[competitor])}
                              onChange={() => toggleCompetitorSelection(competitor)}
                              className="w-4 h-4"
                              style={{
                                accentColor: '#fbb832',
                              }}
                              aria-label={`Toggle ${competitor}`}
                            />
                            <span>{competitor}</span>
                          </label>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div
                      className="text-sm rounded-lg border px-3 py-2"
                      style={{
                        borderColor: '#fbb832',
                        backgroundColor: '#fff8ee',
                        color: '#000000',
                      }}
                    >
                      No competitors were detected. The lookup will run for the primary brand only.
                    </div>
                  )}
                  <div
                    className="text-xs"
                    style={{
                      color: '#000000',
                      opacity: 0.7,
                    }}
                  >
                    {selectedCompetitorList.length} competitor
                    {selectedCompetitorList.length === 1 ? '' : 's'} selected (
                    {availableCompetitors.length} available).
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleApproveLookup}
                    disabled={isLoading}
                    className="px-5 py-3 rounded-lg font-medium transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: '#fbb832',
                      color: '#000000',
                    }}
                  >
                    {isLoading ? 'Starting lookup...' : 'Run location lookup'}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-5 py-3 border rounded-lg font-medium transition-opacity hover:opacity-80"
                    style={{
                      borderColor: '#fbb832',
                      color: '#000000',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {statusUpdates.length > 0 && (
              <div
                className="bg-white rounded-lg shadow-sm border p-6"
                style={{
                  borderColor: '#fbb832',
                }}
                aria-live="polite"
              >
                <h3
                  className="text-sm font-semibold mb-3"
                  style={{
                    color: '#000000',
                  }}
                >
                  Search activity
                </h3>
                <ul className="space-y-2">
                  {statusUpdates.map((status) => {
                    const theme = STATUS_THEMES[status.tone]
                    return (
                      <li
                        key={status.id}
                        className="rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                        style={{
                          borderColor: theme.border,
                          backgroundColor: theme.background,
                          color: theme.text,
                        }}
                      >
                        <span>{status.message}</span>
                        <span
                          className="text-xs font-medium uppercase tracking-wide"
                          style={{
                            color: theme.text,
                            opacity: 0.7,
                          }}
                        >
                          {status.timestamp}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
          <div className="space-y-6">
            {isLoading && (
              <div
                className="bg-white rounded-lg shadow-sm border p-12 text-center"
                style={{
                  borderColor: '#fbb832',
                }}
                role="status"
                aria-live="polite"
              >
                <div
                  className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-t-transparent mb-4"
                  style={{
                    borderColor: '#fbb832',
                  }}
                ></div>
                <p
                  className="text-base font-medium"
                  style={{
                    color: '#000000',
                  }}
                >
                  Searching locations...
                </p>
              </div>
            )}
            {!isLoading && result && (
              <>
                <SearchSummary result={result} />
                <div
                  className="bg-white rounded-lg shadow-sm border overflow-hidden flex flex-col max-h-[70vh]"
                  style={{
                    borderColor: '#fbb832',
                  }}
                >
                  <div
                    className="p-6 flex flex-col gap-4 border-b"
                    style={{
                      borderColor: '#fbb832',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <h2
                        className="text-lg font-semibold"
                        style={{
                          color: '#000000',
                        }}
                      >
                        Results (
                        {visibleCounts.verifiedVisible} verified / {visibleCounts.visible} shown
                        {visibleCounts.total !== visibleCounts.visible
                          ? ` of ${visibleCounts.total}`
                          : ''}
                        )
                      </h2>
                      <DownloadActions locations={filteredLocations} />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span
                        className="font-medium"
                        style={{
                          color: '#000000',
                        }}
                      >
                        Filter brands:
                      </span>
                      {CATEGORY_ORDER.map((category) => (
                        <label
                          key={category}
                          className="inline-flex items-center gap-2 px-3 py-1 border rounded-full cursor-pointer select-none hover:opacity-80 transition-opacity"
                          style={{
                            borderColor: '#fbb832',
                            color: '#000000',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={activeBrandTypes[category]}
                            onChange={() => toggleBrandType(category)}
                            className="w-4 h-4"
                            style={{
                              accentColor: '#fbb832',
                            }}
                            aria-label={`Toggle ${CATEGORY_LABELS[category]}`}
                          />
                          <span>
                            {CATEGORY_LABELS[category]} ({categoryCounts[category]})
                          </span>
                        </label>
                      ))}
                    </div>
                    <div
                      className="text-xs"
                      style={{
                        color: '#000000',
                        opacity: 0.7,
                      }}
                    >
                      Showing {visibleCounts.visible} of {visibleCounts.total} entries (
                      {visibleCounts.verifiedVisible} verified locations).
                    </div>
                  </div>
                  <div className="flex-1 overflow-auto">
                    <ResultsTable locations={filteredLocations} />
                  </div>
                </div>
              </>
            )}
            {!isLoading && !result && pendingApproval && (
              <div
                className="bg-white rounded-lg shadow-sm border p-10 text-center"
                style={{
                  borderColor: '#fbb832',
                }}
              >
                <div className="mx-auto max-w-md space-y-3">
                  <h3
                    className="text-lg font-semibold"
                    style={{
                      color: '#000000',
                    }}
                  >
                    Waiting for approval
                  </h3>
                  <p
                    className="text-sm"
                    style={{
                      color: '#000000',
                      opacity: 0.7,
                    }}
                  >
                    Review the competitor list on the left and click “Run location lookup” to start
                    gathering addresses.
                  </p>
                </div>
              </div>
            )}
            {!isLoading && !result && !pendingApproval && !error && (
              <div
                className="bg-white rounded-lg shadow-sm border p-12 text-center"
                style={{
                  borderColor: '#fbb832',
                }}
              >
                <div className="max-w-md mx-auto">
                  <h3
                    className="text-lg font-semibold mb-2"
                    style={{
                      color: '#000000',
                    }}
                  >
                    No search results yet
                  </h3>
                  <p
                    className="text-sm"
                    style={{
                      color: '#000000',
                      opacity: 0.6,
                    }}
                  >
                    Enter a company and location (city, DMA, or state) to get started
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
