import { z } from 'zod'

const schemaVersion = z.literal('1.0.0')
const id = z.string().regex(/^[a-z0-9-]+$/)
const nonEmptyString = z.string().min(1)
const positiveNumber = z.number().positive()
const nonNegativeNumber = z.number().min(0)
const mcuPresetId = z.enum(['soft-street', 'oem-medium', 'firm-track'])
const modeId = z.enum(['fast-road', 'track', 'tarmac-rally'])

export const rangeSchema = z
  .object({
    min: z.number(),
    max: z.number(),
    step: positiveNumber,
  })
  .strict()

const suspensionProperties = {
  architecture: z.string(),
  springMotionRatio: positiveNumber.max(1.5),
  damperMotionRatio: positiveNumber.max(1.5),
  stockShockBumpTravelMm: positiveNumber,
  oemSpringRateNmm: positiveNumber,
  oemBumpStopLengthMm: nonNegativeNumber,
  oemPackerMm: nonNegativeNumber,
  oemMcuPresetId: mcuPresetId,
}

export const frontSuspensionSchema = z
  .object({
    ...suspensionProperties,
    notes: z.string().optional(),
  })
  .strict()

export const rearSuspensionLayoutSchema = z
  .object({
    ...suspensionProperties,
    id,
    label: nonEmptyString,
    isDefault: z.boolean(),
    notes: z.string().optional(),
  })
  .strict()

const massAndDimensionsSchema = z
  .object({
    kerbMassKg: positiveNumber,
    frontWeightPercent: z.number().min(20).max(80),
    wheelbaseMm: positiveNumber,
    unsprungMassFrontKg: positiveNumber,
    unsprungMassRearKg: positiveNumber,
    pitchInertiaFactor: z.number().min(0.5).max(1.5),
  })
  .strict()

const dampersSchema = z
  .object({
    hasAdaptiveDampers: z.boolean(),
    adaptiveSystemName: z.string().nullable().optional(),
    defaultZetaFront: z.number().min(0.1).max(1.2),
    defaultZetaRear: z.number().min(0.1).max(1.2),
    defaultLoweringDropFrontMm: z.number().min(0).max(60),
    defaultLoweringDropRearMm: z.number().min(0).max(60),
    defaultIsFullBodyCoilover: z.boolean(),
  })
  .strict()

const tyresSchema = z
  .object({
    referenceTyreSizeFront: z.string(),
    referenceTyreSizeRear: z.string(),
    defaultTyreRateFrontNmm: positiveNumber,
    defaultTyreRateRearNmm: positiveNumber,
    referencePressureKpa: positiveNumber,
  })
  .strict()

export const platformSchema = z
  .object({
    $schema: z.string().optional(),
    schemaVersion,
    id,
    make: nonEmptyString,
    model: nonEmptyString,
    chassisCode: nonEmptyString,
    displayName: nonEmptyString,
    years: z.string().min(4),
    drivetrain: z.enum(['RWD', 'FWD', 'AWD']),
    notes: z.string().optional(),
    massAndDimensions: massAndDimensionsSchema,
    frontSuspension: frontSuspensionSchema,
    rearSuspensionLayouts: z.array(rearSuspensionLayoutSchema).min(1),
    dampers: dampersSchema,
    tyres: tyresSchema,
    sliderBounds: z
      .object({
        massKg: rangeSchema,
        frontWeightPercent: rangeSchema,
        springRateFrontNmm: rangeSchema,
        springRateRearNmm: rangeSchema,
        tyreRateNmm: rangeSchema,
        zeta: rangeSchema,
        bumpStopLengthMm: rangeSchema,
        packerMm: rangeSchema,
        loweringDropMm: rangeSchema,
        mcuStiffnessNmm: rangeSchema,
      })
      .strict(),
  })
  .strict()

const httpsUrl = z.url({ protocol: /^https$/ })
const productSource = z
  .object({
    label: nonEmptyString,
    url: httpsUrl,
    photo: z
      .object({
        url: httpsUrl,
        alt: nonEmptyString,
        caption: nonEmptyString,
      })
      .strict()
      .optional(),
  })
  .strict()

export const kitSchema = z
  .object({
    id,
    brand: nonEmptyString,
    kitName: nonEmptyString,
    partNumber: z.string().nullable().optional(),
    type: z.enum(['coilover', 'has', 'springs', 'spring-damper']),
    rearLayoutId: id,
    springRateFrontNmm: positiveNumber,
    springRateRearNmm: positiveNumber,
    springRateType: z.enum(['linear', 'published-nominal', 'progressive-estimated', 'custom-typical']),
    defaultZetaFront: z.number().min(0.15).max(1).optional(),
    defaultZetaRear: z.number().min(0.15).max(1).optional(),
    damperProfile: z.enum(['linear', 'oem-twin-tube', 'digressive-monotube']).optional(),
    shockBumpTravelFrontMm: positiveNumber.optional(),
    shockBumpTravelRearMm: positiveNumber.optional(),
    bumpStopLengthFrontMm: nonNegativeNumber.nullable().optional(),
    bumpStopLengthRearMm: nonNegativeNumber.nullable().optional(),
    packerFrontMm: nonNegativeNumber.optional(),
    packerRearMm: nonNegativeNumber.optional(),
    mcuPresetId: mcuPresetId.optional(),
    recommendedDropFrontMm: z.number().min(0).max(60).optional(),
    recommendedDropRearMm: z.number().min(0).max(60).optional(),
    isFullBodyCoilover: z.boolean(),
    retainsEdc: z.enum(['yes', 'no', 'na']),
    edcNotes: z.string().optional(),
    reversible: z.enum(['yes', 'partial', 'no']),
    includesBumpStops: z.boolean().nullable(),
    fitmentNote: nonEmptyString.optional(),
    // Keep existing v1 catalogues with plain HTTPS links readable.
    sources: z
      .array(
        z.union([
          productSource,
          httpsUrl.transform((url) => ({ url, label: new URL(url).hostname, photo: undefined })),
        ]),
      )
      .optional(),
    includesCamberTops: z.boolean().optional(),
    priceAud: positiveNumber,
    recommendedModes: z.array(modeId).optional(),
    notes: z.string(),
  })
  .strict()

export const kitCatalogueSchema = z
  .object({
    $schema: z.string().optional(),
    schemaVersion,
    platformId: id,
    currency: z.literal('AUD'),
    lastVerifiedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    kits: z.array(kitSchema).min(1),
  })
  .strict()

const roadFeatureSchema = z
  .object({
    label: z.string().optional(),
    type: z.enum(['haversine-bump', 'haversine-dip', 'sine-wave', 'kerb-ripple']),
    startM: nonNegativeNumber,
    lengthM: positiveNumber,
    amplitudeMm: z.number(),
    cycles: positiveNumber.optional(),
  })
  .strict()

export const roadSchema = z
  .object({
    $schema: z.string().optional(),
    schemaVersion,
    id,
    name: nonEmptyString,
    category: z.enum(['road-loop', 'impulse']),
    description: z.string(),
    defaultSpeedKmh: positiveNumber,
    speedRangeKmh: z
      .object({
        min: positiveNumber,
        max: positiveNumber,
      })
      .strict(),
    loopable: z.boolean(),
    lengthM: positiveNumber,
    features: z.array(roadFeatureSchema).min(1),
  })
  .strict()
  .refine((r) => r.speedRangeKmh.min <= r.speedRangeKmh.max, {
    message: 'speedRangeKmh.min must be <= max',
  })
  .refine((r) => r.defaultSpeedKmh >= r.speedRangeKmh.min && r.defaultSpeedKmh <= r.speedRangeKmh.max, {
    message: 'defaultSpeedKmh must lie within speedRangeKmh',
  })

const bandSchema = z
  .object({
    min: z.number(),
    ideal: z.number(),
    max: z.number(),
    cautionMargin: nonNegativeNumber,
  })
  .strict()

export const modeSchema = z
  .object({
    id: modeId,
    name: z.string(),
    shortSummary: z.string(),
    typicalSurface: z.string(),
    priorities: z.array(z.string()).min(1),
    defaultRoadProfileId: z.string(),
    referenceSpeedKmh: positiveNumber,
    targets: z
      .object({
        frontFrequencyHz: bandSchema,
        rearFrequencyHz: bandSchema,
        frequencyRatio: bandSchema,
        zeta: bandSchema,
        minFreeWheelBumpTravelMm: nonNegativeNumber,
        cautionFreeWheelBumpTravelMm: nonNegativeNumber,
        minSafeEffectiveZeta: z.number().min(0.05).max(1),
        cautionEffectiveZeta: z.number().min(0.05).max(1),
        flatRidePreferred: z.boolean(),
      })
      .strict(),
    recommendedBaseline: z
      .object({
        targetFrontFrequencyHz: positiveNumber,
        targetRearFrequencyHz: positiveNumber,
        targetZetaFront: z.number().min(0.15).max(1),
        targetZetaRear: z.number().min(0.15).max(1),
        targetMcuPresetId: mcuPresetId,
        targetPackerMm: nonNegativeNumber,
      })
      .strict(),
    feedbackCopy: z
      .object({
        passSummary: z.string(),
        cautionSummary: z.string(),
        warningSummary: z.string(),
      })
      .strict(),
  })
  .strict()

export const drivingModesSchema = z
  .object({
    $schema: z.string().optional(),
    schemaVersion,
    modes: z.array(modeSchema).min(1),
  })
  .strict()

const hex = z.string().regex(/^#[0-9a-f]{6}$/)
const svgPath = z.string().regex(/^M[-0-9 MLCZ]+$/)

export const bodySchema = z
  .object({
    $schema: z.string().optional(),
    schemaVersion,
    platformId: id,
    lengthMm: positiveNumber,
    heightMm: positiveNumber,
    frontOverhangMm: positiveNumber,
    rearOverhangMm: positiveNumber,
    credits: z
      .array(
        z
          .object({
            author: nonEmptyString,
            licence: nonEmptyString,
            licenceUrl: z.url(),
            photoUrl: z.url(),
          })
          .strict(),
      )
      .min(1),
    roofFinish: z.enum(['paint', 'carbon']),
    wheel: z
      .object({
        design: z.enum(['v-pair', 'twin-five']),
        pairs: z.number().int().min(3).max(12),
        finish: hex,
        face: hex,
        caliper: hex,
        discFrontMm: positiveNumber,
        discRearMm: positiveNumber,
      })
      .strict(),
    paints: z.array(z.object({ name: nonEmptyString, hex }).strict()).min(1),
    outline: svgPath,
    layers: z.array(
      z
        .object({
          role: z.enum([
            'roof',
            'glassBand',
            'glass',
            'black',
            'chrome',
            'seam',
            'crease',
            'light',
            'flare',
            'shade',
            'sill',
            'trim',
            'grille',
            'reflector',
            'lampRear',
            'lampGlow',
            'lampFront',
            'lampGlow2',
            'lampClear',
            'marker',
            'fog',
            'handle',
            'handleSlot',
            'badge',
            'mirror',
            'mirrorShade',
            'spoiler',
            'spoilerShade',
          ]),
          d: svgPath,
        })
        .strict(),
    ),
  })
  .strict()

export const roadProfileSchema = roadSchema
export const drivingModeSchema = modeSchema

export type Platform = z.infer<typeof platformSchema>
export type Kit = z.infer<typeof kitSchema>
export type KitCatalogue = z.infer<typeof kitCatalogueSchema>
export type Road = z.infer<typeof roadSchema>
export type Mode = z.infer<typeof modeSchema>
export type DrivingModes = z.infer<typeof drivingModesSchema>
export type Body = z.infer<typeof bodySchema>
