"use client";
import { LuLayoutGrid, LuWallet, LuCoins, LuCalendarDays, LuZap } from "react-icons/lu";
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const menuItems = [
  { name: 'Panel',    icon: <LuLayoutGrid size={20} />,    href: '/' },
  { name: 'Gastos',   icon: <LuWallet size={20} />,        href: '/gastos' },
  { name: 'Ingresos', icon: <LuCoins size={20} />,         href: '/ingresos' },
  { name: 'Ciclos',   icon: <LuCalendarDays size={20} />,  href: '/ciclos' },
  { name: 'IA',       icon: <LuZap size={20} />,          href: '/ia' },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      <header className="md:hidden sticky top-0 z-40 bg-[#0E0E15] border-b border-[#1f2228]">
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-white">CutFlow</span>
          <nav className="flex items-center gap-1">
            {menuItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-label={item.name}
                  className={`p-2 rounded-xl transition-all duration-200 ${
                    isActive
                      ? 'bg-[#1e293b] text-[#3b82f6]'
                      : 'text-gray-400 hover:bg-[#121418] hover:text-white'
                  }`}
                >
                  {item.icon}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <aside className="hidden md:flex w-64 shrink-0 h-screen bg-[#0E0E15] border-r border-[#1f2228] flex-col p-4 sticky top-0">
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 mb-10 mt-2">
          <span className="text-xl font-bold tracking-tight text-white">CutFlow</span>
        </div>

        {/* Navegación */}
        <nav className="flex-1 space-y-1">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${
                  isActive 
                    ? 'bg-[#1e293b] text-[#3b82f6]' 
                    : 'text-gray-400 hover:bg-[#121418] hover:text-white'
                }`}
              >
                <span className={isActive ? 'text-[#3b82f6]' : 'text-gray-400 group-hover:text-white'}>
                  {item.icon}
                </span>
                <span className="font-medium">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}