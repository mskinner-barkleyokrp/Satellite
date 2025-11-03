import React, { useState, Fragment } from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { LocationData } from '../App'
interface ResultsTableProps {
  locations: LocationData[]
}
const CATEGORY_STYLES: Record<
  LocationData['category'],
  { label: string; background: string; text: string }
> = {
  primary: {
    label: 'Primary',
    background: '#fbb832',
    text: '#000000',
  },
  competitor: {
    label: 'Competitor',
    background: '#e0f2fe',
    text: '#0c4a6e',
  },
  additional: {
    label: 'Additional',
    background: '#ede9fe',
    text: '#4c1d95',
  },
}
export function ResultsTable({ locations }: ResultsTableProps) {
  const [filterBrand, setFilterBrand] = useState('')
  const filteredLocations = filterBrand
    ? locations.filter((l) =>
        l.brand.toLowerCase().includes(filterBrand.toLowerCase()),
      )
    : locations
  const groupedByBrand = filteredLocations.reduce(
    (acc, location) => {
      if (!acc[location.brand]) {
        acc[location.brand] = []
      }
      acc[location.brand].push(location)
      return acc
    },
    {} as Record<string, LocationData[]>,
  )
  return (
    <div>
      <div
        className="p-4 border-b"
        style={{
          borderColor: '#fbb832',
        }}
      >
        <input
          type="text"
          placeholder="Filter by brand"
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          className="w-full max-w-xs px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
          style={{
            borderColor: '#fbb832',
          }}
          aria-label="Filter results by brand"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th
                className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{
                  color: '#000000',
                  opacity: 0.7,
                }}
              >
                Brand
              </th>
              <th
                className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{
                  color: '#000000',
                  opacity: 0.7,
                }}
              >
                Type
              </th>
              <th
                className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{
                  color: '#000000',
                  opacity: 0.7,
                }}
              >
                Location Name
              </th>
              <th
                className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{
                  color: '#000000',
                  opacity: 0.7,
                }}
              >
                Full Address
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {Object.entries(groupedByBrand).map(([brand, brandLocations]) => (
              <Fragment key={brand}>
                {brandLocations.map((location, idx) => (
                  <tr
                    key={`${brand}-${idx}`}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-medium"
                          style={{
                            color: '#000000',
                          }}
                        >
                          {location.brand}
                        </span>
                        {location.notFound && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded"
                            style={{
                              backgroundColor: '#fbb832',
                              color: '#000000',
                            }}
                          >
                            <AlertCircleIcon className="w-3 h-3" />
                            Not Found
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold"
                        style={{
                          backgroundColor: CATEGORY_STYLES[location.category].background,
                          color: CATEGORY_STYLES[location.category].text,
                        }}
                      >
                        {CATEGORY_STYLES[location.category].label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        style={{
                          color: '#000000',
                        }}
                      >
                        {location.notFound ? 'N/A' : location.locationName}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        style={{
                          color: '#000000',
                          opacity: 0.7,
                        }}
                      >
                        {location.notFound ? 'N/A' : location.fullAddress}
                      </span>
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {filteredLocations.length === 0 && (
        <div
          className="p-8 text-center text-sm"
          style={{
            color: '#000000',
            opacity: 0.5,
          }}
        >
          No locations match your filter
        </div>
      )}
    </div>
  )
}

