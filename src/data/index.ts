import {
  bodySchema,
  drivingModesSchema,
  kitCatalogueSchema,
  platformSchema,
  roadSchema,
  type Body,
  type Kit,
  type KitCatalogue,
  type Mode,
  type Platform,
  type Road,
} from '../types'

const platformModules = import.meta.glob('../../data/platforms/*.json', {
  eager: true,
  import: 'default',
})
const kitModules = import.meta.glob('../../data/kits/*.json', {
  eager: true,
  import: 'default',
})
const roadModules = import.meta.glob('../../data/road-profiles/*.json', {
  eager: true,
  import: 'default',
})
const modeModules = import.meta.glob('../../data/modes/*.json', {
  eager: true,
  import: 'default',
})

const bodyModules = import.meta.glob('../../data/bodies/*.json', {
  eager: true,
  import: 'default',
})

export const platforms: Platform[] = Object.values(platformModules).map((module) =>
  platformSchema.parse(module),
)

export const modes: Mode[] = Object.values(modeModules).flatMap(
  (module) => drivingModesSchema.parse(module).modes,
)

export const roads: Road[] = Object.values(roadModules).map((module) => roadSchema.parse(module))

const kitCatalogues: KitCatalogue[] = Object.values(kitModules).map((module) =>
  kitCatalogueSchema.parse(module),
)

const bodies = new Map<string, Body>(
  Object.values(bodyModules).map((module) => {
    const body = bodySchema.parse(module)
    return [body.platformId, body] as const
  }),
)

function assertUniqueIds(items: Array<{ id: string }>, label: string): void {
  const ids = new Set<string>()
  for (const item of items) {
    if (ids.has(item.id)) {
      throw new Error(`Duplicate ${label} id: ${item.id}`)
    }
    ids.add(item.id)
  }
}

assertUniqueIds(platforms, 'platform')
assertUniqueIds(modes, 'mode')
assertUniqueIds(roads, 'road')

const platformsById = new Map(platforms.map((platform) => [platform.id, platform] as const))
const roadIds = new Set(roads.map((road) => road.id))
const modeIds = new Set(modes.map((mode) => mode.id))

for (const platform of platforms) {
  if (!bodies.has(platform.id)) {
    throw new Error(`Platform ${platform.id} has no side elevation in data/bodies`)
  }
  const layoutIds = new Set<string>()
  let defaultLayoutCount = 0

  for (const layout of platform.rearSuspensionLayouts) {
    if (layoutIds.has(layout.id)) {
      throw new Error(`Duplicate rear layout id "${layout.id}" on platform ${platform.id}`)
    }
    layoutIds.add(layout.id)
    if (layout.isDefault) {
      defaultLayoutCount += 1
    }
  }

  if (defaultLayoutCount !== 1) {
    throw new Error(`Platform ${platform.id} must have exactly one default rear layout`)
  }
}

for (const catalogue of kitCatalogues) {
  const platform = platformsById.get(catalogue.platformId)
  if (!platform) {
    throw new Error(`Kit catalogue references unknown platform: ${catalogue.platformId}`)
  }

  const layoutIds = new Set(platform.rearSuspensionLayouts.map((layout) => layout.id))
  const kitIds = new Set<string>()

  for (const kit of catalogue.kits) {
    if (kitIds.has(kit.id)) {
      throw new Error(`Duplicate kit id "${kit.id}" for platform ${catalogue.platformId}`)
    }
    kitIds.add(kit.id)

    if (!layoutIds.has(kit.rearLayoutId)) {
      throw new Error(`Kit ${kit.id} references unknown rear layout: ${kit.rearLayoutId}`)
    }

    for (const recommendedMode of kit.recommendedModes ?? []) {
      if (!modeIds.has(recommendedMode)) {
        throw new Error(`Kit ${kit.id} references unknown mode: ${recommendedMode}`)
      }
    }
  }
}

for (const mode of modes) {
  if (!roadIds.has(mode.defaultRoadProfileId)) {
    throw new Error(`Mode ${mode.id} references unknown road profile: ${mode.defaultRoadProfileId}`)
  }
}

export function kitsFor(platformId: string): Kit[] {
  return kitCatalogues
    .filter((catalogue) => catalogue.platformId === platformId)
    .flatMap((catalogue) => catalogue.kits)
}

export function bodyFor(platformId: string): Body {
  return bodies.get(platformId)!
}
