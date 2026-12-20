import { CompanyEntity } from '../types/vault';
import { useI18n } from '../utils/i18n';

interface InlineClientFilterProps {
  companies: CompanyEntity[];
  value: string;
  onChange?: (companyId: string) => void;
  className?: string;
}

export function InlineClientFilter({
  companies,
  value,
  onChange,
  className = '',
}: InlineClientFilterProps) {
  const { t } = useI18n();
  if (!onChange) return null;

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={t('Filter Perusahaan Klien', 'Client Company Filter')}
      className={`h-10 max-w-[220px] shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 ${className}`}
    >
      <option value="all" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
        {t(`Semua Klien (${companies.length})`, `All Clients (${companies.length})`)}
      </option>
      {companies.map((c) => (
        <option
          key={c.id}
          value={c.id}
          className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
        >
          {c.code ? `[${c.code}] ` : ''}{c.name}
        </option>
      ))}
    </select>
  );
}
