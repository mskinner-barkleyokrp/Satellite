import React, { useState } from 'react'
interface AdvancedOptionsProps {
  options: {
    brands: string[]
    includeRetailers: boolean
    coverageLevel: 'standard' | 'exhaustive'
  }
  setOptions: (options: any) => void
}
export function AdvancedOptions({ options, setOptions }: AdvancedOptionsProps) {
  const [brandInput, setBrandInput] = useState('')
  const addBrand = () => {
    if (brandInput.trim() && !options.brands.includes(brandInput.trim())) {
      setOptions({
        ...options,
        brands: [...options.brands, brandInput.trim()],
      })
      setBrandInput('')
    }
  }
  const removeBrand = (brand: string) => {
    setOptions({
      ...options,
      brands: options.brands.filter((b) => b !== brand),
    })
  }
  return (
    <div
      className="mt-4 p-4 rounded-lg border space-y-4"
      style={{
        backgroundColor: '#fff8ee',
        borderColor: '#fbb832',
      }}
    >
      <h3
        className="text-sm font-semibold"
        style={{
          color: '#000000',
        }}
      >
        Advanced Options
      </h3>
      <div>
        <label
          className="block text-sm font-medium mb-2"
          style={{
            color: '#000000',
          }}
        >
          Additional Brands
        </label>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={brandInput}
            onChange={(e) => setBrandInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addBrand()}
            placeholder="Add a brand"
            className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2"
            style={{
              borderColor: '#fbb832',
            }}
          />
          <button
            onClick={addBrand}
            className="px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-90"
            style={{
              backgroundColor: '#fbb832',
              color: '#000000',
            }}
          >
            Add
          </button>
        </div>
        {options.brands.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {options.brands.map((brand) => (
              <span
                key={brand}
                className="inline-flex items-center gap-1 px-3 py-1 bg-white border rounded-full text-sm"
                style={{
                  borderColor: '#fbb832',
                  color: '#000000',
                }}
              >
                {brand}
                <button
                  onClick={() => removeBrand(brand)}
                  className="font-medium hover:opacity-70 transition-opacity"
                  style={{
                    color: '#000000',
                  }}
                  aria-label={`Remove ${brand}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="include-retailers"
          checked={options.includeRetailers}
          onChange={(e) =>
            setOptions({
              ...options,
              includeRetailers: e.target.checked,
            })
          }
          className="w-4 h-4 rounded"
          style={{
            accentColor: '#fbb832',
          }}
        />
        <label
          htmlFor="include-retailers"
          className="text-sm"
          style={{
            color: '#000000',
          }}
        >
          Include authorized retailers/kiosks
        </label>
      </div>
      <div>
        <label
          className="block text-sm font-medium mb-2"
          style={{
            color: '#000000',
          }}
        >
          Coverage Level
        </label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="coverage"
              value="standard"
              checked={options.coverageLevel === 'standard'}
              onChange={() =>
                setOptions({
                  ...options,
                  coverageLevel: 'standard',
                })
              }
              className="w-4 h-4"
              style={{
                accentColor: '#fbb832',
              }}
            />
            <span
              className="text-sm"
              style={{
                color: '#000000',
              }}
            >
              Standard
            </span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="coverage"
              value="exhaustive"
              checked={options.coverageLevel === 'exhaustive'}
              onChange={() =>
                setOptions({
                  ...options,
                  coverageLevel: 'exhaustive',
                })
              }
              className="w-4 h-4"
              style={{
                accentColor: '#fbb832',
              }}
            />
            <span
              className="text-sm"
              style={{
                color: '#000000',
              }}
            >
              Exhaustive
            </span>
          </label>
        </div>
      </div>
    </div>
  )
}
