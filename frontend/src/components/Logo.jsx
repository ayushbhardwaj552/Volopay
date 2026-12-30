import { Radar } from 'lucide-react';

export default function Logo({ dark = false, size = 'md' }) {
  const iconBox = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-4 w-4';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} flex items-center justify-center bg-gradient-to-br from-indigo-600 to-slate-900 text-white shadow-sm`}
      >
        <Radar className={iconSize} />
      </div>
      <span className={`${textSize} font-bold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
        Renewal<span className={dark ? 'text-indigo-400' : 'text-indigo-600'}>Radar</span>
      </span>
    </div>
  );
}
