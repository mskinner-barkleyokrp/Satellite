// components/Header.tsx

import React from 'react'
import { Globe } from 'lucide-react'
import Logo from './M1M.png'

const headerContainerClasses =
  'flex items-center justify-between w-full mx-auto px-4 sm:px-6 lg:px-12 max-w-screen-2xl'

const Header: React.FC = () => {
  return (
    <header className="bg-black text-white py-4 border-b border-gray-800 shadow-sm">
      <div className={headerContainerClasses}>
        <div className="flex items-center gap-3">
          <img src={Logo} alt="Data Manager Logo" className="h-12 w-auto object-contain" />
        </div>
        <div className="flex-1 flex justify-center">
          <div className="flex items-center gap-3">
            <Globe className="w-6 h-6 text-[#fbb832]" />
            <div className="text-center">
              <p className="text-lg font-bold tracking-wide text-white">SATELLITE</p>
              <p className="text-xs uppercase tracking-[0.35em] text-gray-400">
                Location Extraction System
              </p>
            </div>
          </div>
        </div>
        <div className="w-16" aria-hidden />
      </div>
    </header>
  )
}

export default Header
