import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { useTranslation } from '../context/LanguageContext';

const steps = [
  { key: 'Pending', labelKey: 'statuses.submitted', fallback: 'Submitted', icon: AlertTriangle, color: 'orange' },
  { key: 'In Progress', labelKey: 'statuses.inProgress', fallback: 'In Progress', icon: Clock, color: 'blue' },
  { key: 'Resolved', labelKey: 'statuses.resolved', fallback: 'Resolved', icon: CheckCircle2, color: 'emerald' },
];

const statusIndex = { Pending: 0, 'In Progress': 1, Resolved: 2, Escalated: 1 };

const StatusTracker = ({ status = 'Pending', compact = false, showLabel = false }) => {
  const { t } = useTranslation();
  const currentIdx = statusIndex[status] ?? 0;

  const activeDotStyles = {
    orange: 'bg-amber-500 ring-2 ring-amber-500/20',
    blue: 'bg-blue-600 ring-2 ring-blue-600/20',
    emerald: 'bg-emerald-600 ring-2 ring-emerald-600/20',
  };

  const activeLineStyles = {
    orange: 'bg-amber-300',
    blue: 'bg-blue-300',
    emerald: 'bg-emerald-400',
  };

  const currentIconStyles = {
    orange: 'bg-amber-50 border-2 border-amber-500 text-amber-700 shadow-xs',
    blue: 'bg-blue-50 border-2 border-blue-600 text-blue-700 shadow-xs',
    emerald: 'bg-emerald-50 border-2 border-emerald-600 text-emerald-700 shadow-xs',
  };

  const activeIconStyles = {
    orange: 'bg-amber-50 border border-amber-300 text-amber-600',
    blue: 'bg-blue-50 border border-blue-300 text-blue-600',
    emerald: 'bg-emerald-50 border border-emerald-300 text-emerald-600',
  };

  const activeTextStyles = {
    orange: 'text-amber-700 font-semibold',
    blue: 'text-blue-700 font-semibold',
    emerald: 'text-emerald-700 font-semibold',
  };

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center">
          {steps.map((step, idx) => {
            const isActive = idx <= currentIdx;
            return (
              <div key={step.key} className="flex items-center">
                <div
                  className={`w-2.5 h-2.5 rounded-full transition-colors duration-200 ${
                    isActive ? activeDotStyles[step.color] : 'bg-gray-200'
                  }`}
                />
                {idx < steps.length - 1 && (
                  <div
                    className={`w-5 h-0.5 transition-colors duration-200 ${
                      idx < currentIdx ? activeLineStyles[steps[idx + 1].color] : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
        {showLabel && (
          <span className="text-[11px] font-medium text-gray-500 tabular-nums">
            {t('myComplaints.stepPrefix', 'Step')} {currentIdx + 1}/3 · {t(steps[currentIdx]?.labelKey, steps[currentIdx]?.fallback)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between w-full">
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const isActive = idx <= currentIdx;
        const isCurrent = idx === currentIdx;

        let iconStyle = 'bg-gray-50 border border-gray-200 text-gray-400';
        if (isCurrent) iconStyle = currentIconStyles[step.color];
        else if (isActive) iconStyle = activeIconStyles[step.color];

        return (
          <div key={step.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all duration-200 ${iconStyle}`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <span
                className={`text-[11px] sm:text-xs mt-2 font-medium text-center transition-colors duration-200 ${
                  isCurrent ? activeTextStyles[step.color] : isActive ? 'text-gray-700' : 'text-gray-400'
                }`}
              >
                {t(step.labelKey, step.fallback)}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1.5 sm:mx-3 rounded-full transition-colors duration-200 ${
                  idx < currentIdx ? 'bg-emerald-500' : 'bg-gray-200'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default StatusTracker;
