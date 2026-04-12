import React from 'react';

interface StatCardProps {
  title: string;
  amount: string;
  sub: string;
  icon: React.ReactNode;
  color: string;
}

export default function StatCard({ title, amount, sub, icon, color }: StatCardProps) {
  return (
    <div className="bg-[#16161F] p-4 rounded-2xl border border-gray-800 flex flex-col justify-between hover:bg-[#1e2229] transition-colors cursor-default min-h-[100px]">
      <div className="flex items-center gap-1.5 text-gray-500 text-[9px] font-bold mb-2 tracking-widest uppercase">
        {icon}
        <span>{title}</span>
      </div>
      <div className={`text-xl font-bold leading-tight ${color}`}>{amount}</div>
      <p className="text-gray-600 text-[10px] mt-1.5">{sub}</p>
    </div>
  );
}
