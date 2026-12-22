import { useEffect, useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Kit, Platform } from '../types'

type FilterState = {
  type: string
  edc: string
  reversibility: string
  bumpStops: string
  layout: string
  maxPrice: string
}

const EMPTY_FILTERS: FilterState = {
  type: 'all',
  edc: 'all',
  reversibility: 'all',
  bumpStops: 'all',
  layout: 'all',
  maxPrice: '',
}

const TYPE_LABELS: Record<Kit['type'], string> = {
  coilover: 'Coilover',
  has: 'HAS',
  'spring-damper': 'Spring / damper',
}

const EDC_LABELS: Record<Kit['retainsEdc'], string> = {
  yes: 'Yes',
  no: 'No',
  na: 'N/A',
}

const REVERSIBILITY_LABELS: Record<Kit['reversible'], string> = {
  yes: 'Reversible',
  partial: 'Partially reversible',
  no: 'Not reversible',
}

const rateFormatter = new Intl.NumberFormat('en-AU', {
  maximumFractionDigits: 2,
})
const priceFormatter = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
})

function formatRate(value: number): string {
  return rateFormatter.format(value)
}

function getLayoutLabel(platform: Platform, layoutId: string): string {
  return (
    platform.rearSuspensionLayouts.find((layout) => layout.id === layoutId)?.label ??
    layoutId.replaceAll('-', ' ')
  )
}

type FilterSelectProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

function FilterSelect({ id, label, value, onChange, children }: FilterSelectProps) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded border border-slate-600 bg-[#0b1118] px-2 py-1.5 text-xs text-white outline-none focus:border-[#32e6ce] focus:ring-1 focus:ring-[#32e6ce]"
      >
        {children}
      </select>
    </div>
  )
}

type KitScannerProps = {
  platform: Platform
  kits: Kit[]
  onLoad: (kit: Kit) => void
}

export default function KitScanner({ platform, kits, onLoad }: KitScannerProps) {
  const [filters, setFilters] = useState<FilterState>({ ...EMPTY_FILTERS })
  const idPrefix = useId()

  useEffect(() => {
    setFilters({ ...EMPTY_FILTERS })
  }, [platform.id])

  const updateFilter = (key: keyof FilterState, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  const filteredKits = useMemo(() => {
    const maximumPrice = filters.maxPrice === '' ? Number.POSITIVE_INFINITY : Number(filters.maxPrice)

    return kits.filter(
      (kit) =>
        (filters.type === 'all' || kit.type === filters.type) &&
        (filters.edc === 'all' || kit.retainsEdc === filters.edc) &&
        (filters.reversibility === 'all' || kit.reversible === filters.reversibility) &&
        (filters.bumpStops === 'all' || kit.includesBumpStops === (filters.bumpStops === 'included')) &&
        (filters.layout === 'all' || kit.rearLayoutId === filters.layout) &&
        kit.priceAud <= maximumPrice,
    )
  }, [filters, kits])

  const resetFilters = () => setFilters({ ...EMPTY_FILTERS })

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-lg border border-slate-700/70 bg-[#101720] p-4 text-white shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-700/70 pb-3">
        <div>
          <h2 id={`${idPrefix}-heading`} className="text-sm font-semibold tracking-wide text-white">
            Aftermarket kit scanner
          </h2>
          <p className="mt-1 text-xs text-slate-400">{platform.displayName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" data-testid="kit-result-count" className="text-xs text-slate-300">
            Showing {filteredKits.length} of {kits.length} kits
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded border border-slate-600 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:border-slate-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#32e6ce]"
          >
            Reset filters
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <FilterSelect
          id={`${idPrefix}-type`}
          label="Kit type"
          value={filters.type}
          onChange={(value) => updateFilter('type', value)}
        >
          <option value="all">All types</option>
          <option value="coilover">Coilover</option>
          <option value="has">HAS</option>
          <option value="spring-damper">Spring / damper</option>
        </FilterSelect>

        <FilterSelect
          id={`${idPrefix}-edc`}
          label="EDC retention"
          value={filters.edc}
          onChange={(value) => updateFilter('edc', value)}
        >
          <option value="all">All EDC states</option>
          <option value="yes">Retained (yes)</option>
          <option value="no">Not retained (no)</option>
          <option value="na">N/A (na)</option>
        </FilterSelect>

        <FilterSelect
          id={`${idPrefix}-reversibility`}
          label="Reversibility"
          value={filters.reversibility}
          onChange={(value) => updateFilter('reversibility', value)}
        >
          <option value="all">All reversibility states</option>
          <option value="yes">Reversible</option>
          <option value="partial">Partially reversible</option>
          <option value="no">Not reversible</option>
        </FilterSelect>

        <FilterSelect
          id={`${idPrefix}-bump-stops`}
          label="Included bump stops"
          value={filters.bumpStops}
          onChange={(value) => updateFilter('bumpStops', value)}
        >
          <option value="all">Any bump stops</option>
          <option value="included">Included</option>
          <option value="excluded">Not included</option>
        </FilterSelect>

        <FilterSelect
          id={`${idPrefix}-layout`}
          label="Rear layout"
          value={filters.layout}
          onChange={(value) => updateFilter('layout', value)}
        >
          <option value="all">All rear layouts</option>
          {platform.rearSuspensionLayouts.map((layout) => (
            <option key={layout.id} value={layout.id}>
              {layout.label}
            </option>
          ))}
        </FilterSelect>

        <div className="min-w-0">
          <label
            htmlFor={`${idPrefix}-max-price`}
            className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400"
          >
            Max AUD price
          </label>
          <input
            id={`${idPrefix}-max-price`}
            type="number"
            min="0"
            step="50"
            inputMode="numeric"
            placeholder="Any"
            value={filters.maxPrice}
            onChange={(event) => updateFilter('maxPrice', event.target.value)}
            className="w-full rounded border border-slate-600 bg-[#0b1118] px-2 py-1.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-[#32e6ce] focus:ring-1 focus:ring-[#32e6ce]"
          />
        </div>
      </div>

      {filteredKits.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-slate-600 p-6 text-center text-sm text-slate-400">
          No kits match the current filters.
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {filteredKits.map((kit) => (
            <li key={kit.id} className="rounded-md border border-slate-700/60 bg-slate-900/30 p-3">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <div className="min-w-0 xl:w-64 xl:shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {kit.brand} {kit.kitName}
                    </h3>
                    <span className="rounded border border-slate-600 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-300">
                      {TYPE_LABELS[kit.type]}
                    </span>
                  </div>
                  {kit.partNumber ? (
                    <p className="mt-1 text-[11px] text-slate-500">Part no. {kit.partNumber}</p>
                  ) : null}
                </div>

                <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3 2xl:grid-cols-6">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Front spring</dt>
                    <dd className="mt-0.5 text-[#32e6ce]">
                      {formatRate(kit.springRateFrontNmm)} N/mm
                      <span className="text-slate-400">
                        {' '}
                        / {formatRate(kit.springRateFrontNmm / 9.80665)} kgf/mm
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Rear spring</dt>
                    <dd className="mt-0.5 text-[#ff9955]">
                      {formatRate(kit.springRateRearNmm)} N/mm
                      <span className="text-slate-400">
                        {' '}
                        / {formatRate(kit.springRateRearNmm / 9.80665)} kgf/mm
                      </span>
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Rear layout</dt>
                    <dd className="mt-0.5 break-words text-slate-200">
                      {getLayoutLabel(platform, kit.rearLayoutId)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">EDC</dt>
                    <dd className="mt-0.5 text-slate-200">{EDC_LABELS[kit.retainsEdc]}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Reversibility</dt>
                    <dd className="mt-0.5 text-slate-200">{REVERSIBILITY_LABELS[kit.reversible]}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">Bump stops</dt>
                    <dd className="mt-0.5 text-slate-200">
                      {kit.includesBumpStops ? 'Included' : 'Not included'}
                    </dd>
                  </div>
                </dl>

                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-700/60 pt-2 xl:flex-col xl:items-end xl:border-0 xl:pt-0">
                  <p className="text-sm font-semibold text-white">
                    {priceFormatter.format(kit.priceAud)}{' '}
                    <span className="text-[10px] font-normal text-slate-400">AUD</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onLoad(kit)}
                    className="rounded bg-[#32e6ce] px-3 py-1.5 text-xs font-semibold text-[#101720] transition-colors hover:bg-[#5ff0dc] focus:outline-none focus:ring-2 focus:ring-[#32e6ce] focus:ring-offset-2 focus:ring-offset-[#101720]"
                  >
                    Load into Simulator
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
