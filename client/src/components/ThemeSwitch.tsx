import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../lib/theme';

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'Match device', icon: Monitor },
  { value: 'dark', label: 'Dark', icon: Moon },
];

/** Three icon buttons: light, match the device, dark. The chosen one is marked as pressed. */
export function ThemeSwitch() {
  const { preference, setPreference } = useTheme();
  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="inline-flex gap-1 rounded-full bg-chip p-1"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={preference === value}
          onClick={() => {
            setPreference(value);
          }}
          className={`grid size-9 place-items-center rounded-full ${
            preference === value ? 'bg-surface text-brand-link shadow-sm' : 'text-ink-soft'
          }`}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}
