import React, { useMemo, useState } from 'react'
import { DownloadIcon, CopyIcon, CheckIcon } from 'lucide-react'
import { LocationData } from '../App'
interface DownloadActionsProps {
  locations: LocationData[]
}
export function DownloadActions({ locations }: DownloadActionsProps) {
  const [copied, setCopied] = useState(false)
  const validLocations = useMemo(
    () => locations.filter((location) => !location.notFound),
    [locations],
  )
  const hasDownloadable = validLocations.length > 0
  const generateCSV = () => {
    const header = 'Brand,Location Name,Full Address\n'
    const rows = validLocations
      .map((l) => `"${l.brand}","${l.locationName}","${l.fullAddress}"`)
      .join('\n')
    return header + rows
  }
  const handleDownload = () => {
    if (!hasDownloadable) {
      return
    }
    const csv = generateCSV()
    const blob = new Blob([csv], {
      type: 'text/csv',
    })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `retail-locations-${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  }
  const handleCopy = async () => {
    if (!hasDownloadable) {
      return
    }
    const csv = generateCSV()
    await navigator.clipboard.writeText(csv)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="flex gap-2">
      <button
        onClick={handleCopy}
        disabled={!hasDownloadable}
        className="flex items-center gap-2 px-4 py-2 text-sm border rounded-lg font-medium transition-opacity hover:opacity-70 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          borderColor: '#fbb832',
          color: '#000000',
        }}
        aria-label="Copy CSV to clipboard"
        title={
          hasDownloadable ? 'Copy verified locations to your clipboard' : 'No verified locations yet'
        }
      >
        {copied ? (
          <>
            <CheckIcon
              className="w-4 h-4"
              style={{
                color: '#fbb832',
              }}
            />
            Copied
          </>
        ) : (
          <>
            <CopyIcon className="w-4 h-4" />
            Copy
          </>
        )}
      </button>
      <button
        onClick={handleDownload}
        disabled={!hasDownloadable}
        className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg font-medium transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          backgroundColor: '#fbb832',
          color: '#000000',
        }}
        aria-label="Download CSV file"
        title={hasDownloadable ? 'Download a CSV of verified locations' : 'No verified locations yet'}
      >
        <DownloadIcon className="w-4 h-4" />
        Download CSV
      </button>
    </div>
  )
}
