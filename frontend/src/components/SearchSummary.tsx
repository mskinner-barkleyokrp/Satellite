import React from 'react'
import { SearchResult } from '../App'
interface SearchSummaryProps {
  result: SearchResult
}
export function SearchSummary({ result }: SearchSummaryProps) {
  const totalLocations = result.locations.length
  const verifiedCount = result.locations.filter((location) => !location.notFound).length
  const primaryCount = result.locations.filter(
    (location) => location.category === 'primary' && !location.notFound,
  ).length
  const competitorCount = result.locations.filter(
    (location) => location.category === 'competitor' && !location.notFound,
  ).length
  return (
    <div
      className="rounded-lg p-5 mb-6 border"
      style={{
        backgroundColor: '#fff8ee',
        borderColor: '#fbb832',
      }}
    >
      <h3
        className="text-sm font-semibold mb-3"
        style={{
          color: '#000000',
        }}
      >
        Search Parameters
      </h3>
      <div
        className="text-sm space-y-2"
        style={{
          color: '#000000',
          opacity: 0.8,
        }}
      >
        <p>
          <span className="font-medium">Location:</span> {result.location}
        </p>
        <p>
          <span className="font-medium">Primary Brand:</span>{' '}
          {result.primaryBrand}
        </p>
        <p>
          <span className="font-medium">Competitors:</span>{' '}
          {result.competitors.length ? result.competitors.join(', ') : 'None'}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div
          className="rounded-lg border px-3 py-2"
          style={{
            borderColor: '#fbb832',
            backgroundColor: '#ffffff',
            color: '#000000',
          }}
        >
          <p className="font-semibold text-base">{verifiedCount}</p>
          <p className="opacity-70 text-xs uppercase tracking-wide">Verified locations</p>
        </div>
        <div
          className="rounded-lg border px-3 py-2"
          style={{
            borderColor: '#fbb832',
            backgroundColor: '#ffffff',
            color: '#000000',
          }}
        >
          <p className="font-semibold text-base">{primaryCount}</p>
          <p className="opacity-70 text-xs uppercase tracking-wide">Primary locations</p>
        </div>
        <div
          className="rounded-lg border px-3 py-2"
          style={{
            borderColor: '#fbb832',
            backgroundColor: '#ffffff',
            color: '#000000',
          }}
        >
          <p className="font-semibold text-base">{competitorCount}</p>
          <p className="opacity-70 text-xs uppercase tracking-wide">Competitor locations</p>
        </div>
        <div
          className="rounded-lg border px-3 py-2 sm:col-span-3"
          style={{
            borderColor: '#fbb832',
            backgroundColor: '#ffffff',
            color: '#000000',
          }}
        >
          <p className="font-semibold text-base">{totalLocations}</p>
          <p className="opacity-70 text-xs uppercase tracking-wide">Total rows (including not found)</p>
        </div>
      </div>
    </div>
  )
}
