export function eligibleBirthDate(value: string) {
  const cutoff = new Date();
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 16);
  const entered = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(entered.getTime()) || entered.toISOString().slice(0, 10) !== value) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "1900-01-01" && value <= cutoff.toISOString().slice(0, 10);
}

export function BirthDateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <label htmlFor="birth-date" className="block text-sm font-medium text-cream">Date of birth</label>
      <input id="birth-date" type="date" required min="1900-01-01" autoComplete="bday"
        value={value} onChange={(e) => onChange(e.target.value)} aria-describedby="birth-help"
        className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-cream" />
      <p id="birth-help" className="text-xs text-muted">You must be at least 16. Your account stores only whether you meet the age requirement.</p>
      {value && !eligibleBirthDate(value) && <p role="alert" className="text-sm text-rose-300">Enter a valid date of birth. You must be 16 or older to play.</p>}
    </div>
  );
}
