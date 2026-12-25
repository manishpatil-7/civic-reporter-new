import React from 'react';

const Badge = ({ children, icon: Icon, className = "" }) => {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/60 ${className}`}>
      {Icon && <span className="flex items-center justify-center w-3 h-3">{Icon}</span>}
      {children}
    </span>
  );
};

export default Badge;
