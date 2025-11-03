import React from 'react'
import { SearchIcon, XIcon } from 'lucide-react'
interface SearchInputProps {
  prompt: string
  setPrompt: (value: string) => void
  isLoading: boolean
  onSearch: () => void
  onReset: () => void
  hasResults: boolean
}
export function SearchInput({
  prompt,
  setPrompt,
  isLoading,
  onSearch,
  onReset,
  hasResults,
}: SearchInputProps) {
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isLoading) {
      onSearch()
    }
  }
  return (
    <div className="space-y-4">
      <div className="relative">
        <label
          htmlFor="search-input"
          className="block text-sm font-medium mb-2"
          style={{
            color: '#000000',
          }}
        >
          Search Query
        </label>
        <div className="relative">
          <input
            id="search-input"
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyPress={handleKeyPress}
          placeholder="e.g., T-Mobile in Kansas City, MO or Nike in Texas"
            disabled={isLoading}
            className="w-full px-4 py-3 pr-12 border rounded-lg focus:outline-none focus:ring-2 disabled:bg-gray-100 disabled:cursor-not-allowed transition-all"
            style={{
              borderColor: '#fbb832',
            }}
            aria-label="Enter company and location to search"
          />
          {prompt && !isLoading && (
            <button
              onClick={() => setPrompt('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 hover:opacity-70 transition-opacity"
              style={{
                color: '#000000',
                opacity: 0.4,
              }}
              aria-label="Clear search"
            >
              <XIcon className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
      <div className="flex gap-3">
        <button
          onClick={onSearch}
          disabled={isLoading || !prompt.trim()}
          className="flex items-center gap-2 px-6 py-3 rounded-lg disabled:bg-gray-300 disabled:cursor-not-allowed font-medium transition-opacity hover:opacity-90"
          style={{
            backgroundColor: '#fbb832',
            color: '#000000',
          }}
        >
          <SearchIcon className="w-5 h-5" />
          {isLoading ? 'Searching...' : 'Search'}
        </button>
        {hasResults && (
          <button
            onClick={onReset}
            className="px-6 py-3 border rounded-lg font-medium transition-opacity hover:opacity-70"
            style={{
              borderColor: '#fbb832',
              color: '#000000',
            }}
          >
            New Search
          </button>
        )}
      </div>
    </div>
  )
}
