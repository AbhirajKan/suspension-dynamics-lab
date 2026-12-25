import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { modes, roads } from '../data'
import { bump } from '../physics/bumpStop'
import { damperForceShaft } from '../physics/damper'
import { roadAt } from '../physics/roadProfile'
import { camberAt, rollStiffness } from '../physics/roll'
import { staticModal } from '../physics/staticModal'
import { kmhToMs, mmToM, nmToNmm } from '../physics/units'
import type { Setup } from '../state/setup'
import './Learn.css'

type ExampleProps = { setup: Setup }

const lessons = [
  {
    id: 'travel',
    name: 'Travel',
    title: 'Why does lowering feel firmer?',
    lead: 'With a shorter spring on the same damper, the wheel usually has less room to rise before it loads the bump stop. This rubber or foam cushion acts like a second spring that gets stiffer as it compresses.',
    example: Travel,
    exercise:
      'Compare two ride heights on the same road at the same speed. In Numbers, check Time on the stop. Some contact is normal. In Travel, see how quickly the wheel load rises after contact.',
    reading: [
      [
        'Suspension Secrets · Setting ride height',
        'https://suspensionsecrets.co.uk/coilovers-installing-and-setting-ride-height-correctly/',
      ],
    ],
  },
  {
    id: 'springs',
    name: 'Springs',
    title: 'What does the wheel feel?',
    lead: 'A spring mounted inboard can compress less than the wheel moves. That leverage reduces the force felt at the wheel. The spring and damper can sit at different points on the same arm.',
    example: Springs,
    exercise:
      'In the setup sheet, enable Keep my dampers and raise the rear spring rate. Check the change in ride frequency and damping ratio. Then undo the change.',
    reading: [
      [
        'Suspension Secrets · Wheel rate and roll stiffness',
        'https://suspensionsecrets.co.uk/wheel-rate-and-chassis-roll-stiffness/',
      ],
      ['OptimumG · Ride frequency', 'https://optimumg.com/springsdampers1/'],
    ],
  },
  {
    id: 'dampers',
    name: 'Dampers',
    title: 'How does a damper control bounce?',
    lead: 'A spring stores energy. A damper turns motion into heat by resisting compression (bump) and extension (rebound). A sharp edge can move the shaft quickly even at low driving speed.',
    example: Dampers,
    exercise:
      'Open Dampers and compare the shaft speeds on two roads. Change only the front rebound factor and use One bump to see how quickly the body settles.',
    reading: [
      [
        'Suspension Secrets · Reading a damper dyno',
        'https://suspensionsecrets.co.uk/damper-dyno-graphs-explained/',
      ],
      ['OptimumG · Damping ratio', 'https://optimumg.com/tech-tip-springs-dampers-part-three/'],
      [
        'MIT · Mechanical vibration',
        'https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/pages/mechanical-vibration/',
      ],
    ],
  },
  {
    id: 'road',
    name: 'Road',
    title: 'Why does speed change the ride?',
    lead: 'Driving faster brings the bumps closer together in time. The front wheels meet each bump first. The delay before the rear wheels arrive affects how much the body rises and falls (heave) or rocks nose to tail (pitch).',
    example: Road,
    exercise:
      'Choose Fast Road and log two runs at different speeds. Compare vertical body acceleration and tyre load variation. A smoother body ride can still come with larger changes in tyre load.',
    reading: [['OptimumG · Wheelbase, speed and pitch', 'https://optimumg.com/springsdampers1/']],
  },
  {
    id: 'geometry',
    name: 'Geometry',
    title: 'How does wheel travel change camber?',
    lead: 'Camber is the tilt of a wheel viewed from the front. Negative camber tips the top towards the car. As the wheel rises, the suspension links can change that tilt. The change per unit of travel is called camber gain.',
    example: Geometry,
    exercise:
      'In Camber through travel, enter a measured static angle and gain. Check whether the simulated wheel travel stays within the range you measured before using the estimate.',
    reading: [
      ['Suspension Secrets · Camber gain', 'https://suspensionsecrets.co.uk/camber-gain/'],
      ['OptimumG · Roll stiffness', 'https://optimumg.com/springs-dampers-part-two/'],
    ],
  },
]

export default function Learn({
  setup,
  onBench,
  topic,
}: ExampleProps & { onBench: () => void; topic?: string }) {
  const lesson = lessons.find(({ id }) => id === topic) ?? lessons[0]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (topic !== lesson.id) return
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'nearest' })
  }, [topic, lesson.id])
  const Example = lesson.example
  return (
    <section className="learn" aria-labelledby="learn-heading">
      <div>
        <h2 id="learn-heading">Suspension guide</h2>
        <nav aria-label="Suspension topics">
          {lessons.map(({ id, name }) => (
            <a key={id} href={'#' + id} aria-current={id === lesson.id ? 'location' : undefined}>
              {name}
            </a>
          ))}
        </nav>
      </div>
      <article key={lesson.id} aria-labelledby={lesson.id}>
        <h3 ref={heading} id={lesson.id} tabIndex={-1}>
          {lesson.title}
        </h3>
        <p className="learn-lead">{lesson.lead}</p>
        <Example setup={setup} />
        <section className="learn-exercise">
          <div>
            <h4>Try it on the bench</h4>
            <p>{lesson.exercise}</p>
          </div>
          <button className="primary" onClick={onBench}>
            Open bench
          </button>
        </section>
        <div className="learn-reading">
          <h4>Further reading</h4>
          {lesson.reading.map(([title, url]) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              {title} <ExternalLink aria-label="opens in a new tab" />
            </a>
          ))}
        </div>
      </article>
    </section>
  )
}

type DemoProps = {
  label: string
  unit: string
  min: number
  max: number
  step?: number
  value: number
  set: (value: number) => void
  diagram: ReactNode
  description: string
  readings: [string, string][]
}

function Demo({
  label,
  unit,
  min,
  max,
  step = 1,
  value,
  set,
  diagram,
  description,
  readings,
}: DemoProps) {
  return (
    <figure className="learn-demo">
      <svg viewBox="0 0 320 162" role="img" aria-label={description}>
        {diagram}
      </svg>
      <figcaption>
        <label>
          {label}{' '}
          <strong>
            {value} {unit}
          </strong>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            aria-label={label}
            aria-valuetext={value + ' ' + unit}
            style={{ '--at': ((value - min) / (max - min)) * 100 + '%' } as CSSProperties}
            onChange={(e) => set(e.target.valueAsNumber)}
          />
        </label>
        <dl aria-live="polite">
          {readings.map(([name, amount]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{amount}</dd>
            </div>
          ))}
        </dl>
        <small>Explore here without changing your setup.</small>
      </figcaption>
    </figure>
  )
}

function Travel({ setup }: ExampleProps) {
  const [rise, setRise] = useState(0)
  const a = setup.front
  const corner = staticModal(setup).front
  const stop = bump(a, setup.full, corner, mmToM(rise))
  const clearance = a.stopMm > 0 ? stop.remainingMm : null
  // A schematic cutaway. Keep small changes visible even with long bump stops.
  const sleeve = 101 - rise * 1.5
  const end = clearance === null ? 18 : sleeve - Math.max(0, Math.min(44, clearance * 1.5))
  return (
    <>
      <Demo
        label="Front wheel rise"
        unit="mm"
        min={0}
        max={25}
        value={rise}
        set={setRise}
        description="Front damper sketch. The housing rises towards the stop as the wheel moves up. Clearances are exaggerated."
        diagram={
          <>
            <path d="M32 17H130" stroke="currentColor" strokeWidth="5" />
            <path d={`M81 20V${sleeve}`} stroke="#b3c4c1" strokeWidth="10" />
            {clearance !== null && (
              <g>
                <rect x="57" y="20" width="48" height={end - 20} rx="6" fill="var(--signal)" />
                {[1, 2].map((i) => (
                  <path
                    key={i}
                    d={`M57 ${20 + (i * (end - 20)) / 3}h48`}
                    stroke="#8a5a00"
                    strokeWidth="2"
                  />
                ))}
                <path d="M107 34H152" stroke="currentColor" />
                <text x="161" y="39">
                  Bump stop
                </text>
              </g>
            )}
            <rect x="50" y={sleeve} width="62" height="54" rx="5" fill="#94b2a5" />
            <path d={`M50 ${sleeve + 6}h62`} stroke="#416657" strokeWidth="4" />
            <path d={`M116 ${sleeve + 17}H152`} stroke="currentColor" />
            <text x="161" y={sleeve + 22}>
              Damper body
            </text>
            <text x="161" y="150">
              Front · sketch
            </text>
          </>
        }
        readings={[
          [
            clearance === null
              ? 'Bump stop'
              : stop.contact
                ? 'Wheel travel past contact'
                : 'Wheel travel to contact',
            clearance === null ? 'None' : Math.abs(clearance).toFixed(1) + ' mm',
          ],
          ['Stop force at wheel', stop.force.toFixed(0) + ' N'],
        ]}
      />
      <p>
        Start at 0 mm to check your car at rest. If the stop already carries load, it supports some
        of the body weight and can reduce the actual drop. A packer is a spacer that brings contact
        forward.
      </p>
      <details>
        <summary>How the lab estimates clearance</summary>
        <p>
          Start with bump stroke at stock height. For spring lowering, subtract the nominal drop times the damper motion ratio, keeping at least zero stroke. Then subtract the stop and packer lengths. Divide by the
          damper motion ratio (shaft travel per unit of wheel travel). If the stop is compressed,
          the lab balances its force against the spring before measuring the gap.
        </p>
        <p>
          With independent lower mount adjustment the lab assumes the original compression stroke
          remains available. Real housings and stops vary. Verify clearance and stroke before
          changing hardware.
        </p>
      </details>
    </>
  )
}

function Springs({ setup }: ExampleProps) {
  const [rise, setRise] = useState(10)
  const a = setup.rear
  const c = staticModal(setup).rear
  const lift = (3 * rise) / Math.max(a.springMR, 1)
  const springEnd = 106 - lift * a.springMR
  return (
    <>
      <Demo
        label="Rear wheel rise"
        unit="mm"
        min={0}
        max={20}
        value={rise}
        set={setRise}
        description="Rear spring shortening compared with vertical wheel movement, using the current spring motion ratio."
        diagram={
          <>
            <path d="M25 18H127 M25 106H295" stroke="#b3c4c1" strokeDasharray="4 4" />
            <path d="M48 18H104" stroke="currentColor" strokeWidth="4" />
            <polyline
              points={Array.from(
                { length: 11 },
                (_, i) =>
                  `${i === 0 || i === 10 ? 76 : i % 2 === 0 ? 56 : 96},${18 + ((springEnd - 18) * i) / 10}`,
              ).join(' ')}
              fill="none"
              stroke="var(--signal)"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d={`M48 ${springEnd}H104`} stroke="currentColor" strokeWidth="4" />
            <g transform={`translate(235 ${106 - lift})`}>
              <circle r="25" fill="#19241f" stroke="#adc4ba" strokeWidth="8" />
              <circle r="13" fill="#677c73" stroke="currentColor" strokeWidth="2" />
              <circle r="3" fill="currentColor" />
              <path d="M-37 0H37" stroke="currentColor" strokeDasharray="3 3" />
            </g>
            <path
              d={`M116 106V${springEnd}M281 106V${106 - lift}`}
              stroke="var(--signal)"
              strokeWidth="3"
            />
            <text x="76" y="152" textAnchor="middle">
              Spring
            </text>
            <text x="235" y="152" textAnchor="middle">
              Wheel centre
            </text>
          </>
        }
        readings={[
          ['Spring compression', (rise * a.springMR).toFixed(1) + ' mm'],
          ['Extra force at wheel', (nmToNmm(c.kw) * rise).toFixed(0) + ' N'],
        ]}
      />
      <p>
        Your rear spring moves <b>{a.springMR.toFixed(2)} mm</b> per 1 mm of wheel travel. This is
        its motion ratio. The damper moves {a.damperMR.toFixed(2)} mm. The example isolates the main
        spring, excluding the stop and damper.
      </p>
      <details>
        <summary>From spring rate to ride frequency</summary>
        <p>
          Leverage affects both travel and force. Wheel rate = spring rate × motion ratio². On this
          car, {a.spring.toFixed(1)} N/mm × {a.springMR.toFixed(2)}² gives about{' '}
          <b>{nmToNmm(c.kw).toFixed(1)} N/mm</b>. OptimumG uses the inverse ratio and divides by its
          square. A measured travel ratio already includes installation angle.
        </p>
        <p>
          The tyre and suspension deflect in series. Multiply their rates and divide by their sum to
          get the ride rate. Here it is {c.kr.toFixed(0)} N/m. Divide by the {c.mass.toFixed(1)} kg
          of body mass supported at this corner, take the square root and divide by 2π. That gives{' '}
          <b>{c.hz.toFixed(2)} Hz</b>, or cycles per second, for a simple undamped corner with the
          stop clear.
        </p>
      </details>
    </>
  )
}

function Dampers({ setup }: ExampleProps) {
  const [speed, setSpeed] = useState(50)
  const a = setup.front
  const c = staticModal(setup).front
  const force = (v: number) =>
    Math.abs(damperForceShaft(mmToM(v), c.c / a.damperMR ** 2, a.profile ?? setup.valving, a))
  const peak = Math.max(force(-200), force(200))
  const x = (v: number) => 30 + v * 1.3
  const y = (v: number) => 126 - (force(v) / peak) * 91
  return (
    <>
      <Demo
        label="Front shaft speed"
        unit="mm/s"
        min={0}
        max={200}
        step={5}
        value={speed}
        set={setSpeed}
        description="Front damper force magnitude against shaft speed. Compression is solid and rebound is dashed. The marker shows the selected speed."
        diagram={
          <>
            <text x="30" y="20">
              Force · 0–{peak.toFixed(0)} N
            </text>
            <text x="30" y="147" textAnchor="middle">
              0
            </text>
            <text x="290" y="147" textAnchor="end">
              200 mm/s
            </text>
            <path d="M30 32V126H290" stroke="#b3c4c1" fill="none" />
            <path d={`M${x(speed)} 30V126`} stroke="#b3c4c1" strokeDasharray="2 3" />
            {[1, -1].map((direction) => (
              <g key={direction} stroke={direction === 1 ? 'var(--signal)' : '#fff'}>
                <polyline
                  points={Array.from(
                    { length: 41 },
                    (_, i) => `${x(i * 5)},${y(direction * i * 5)}`,
                  ).join(' ')}
                  fill="none"
                  strokeWidth="3"
                  strokeDasharray={direction === 1 ? undefined : '5 5'}
                />
                <circle
                  cx={x(speed)}
                  cy={y(direction * speed)}
                  r={direction === 1 ? 6 : 3}
                  fill="var(--dark)"
                  strokeWidth="2"
                />
              </g>
            ))}
          </>
        }
        readings={[
          ['Bump · solid', force(speed).toFixed(0) + ' N'],
          ['Rebound · dashed', force(-speed).toFixed(0) + ' N'],
        ]}
      />
      <p>
        The graph shows the magnitude of resisting force for your front damper. A line that gets
        shallower as shaft speed rises is called digressive. These curves use modelled valve
        settings. Check a measured force–speed graph for real hardware.
      </p>
      <details>
        <summary>What does damping ratio (ζ) mean?</summary>
        <p>
          Critical damping is the boundary between oscillating and non-oscillating free motion for a
          simple linear spring and mass. The lab divides the nominal damping coefficient at the
          wheel by twice the square root of ride rate times supported body mass.
        </p>
        <p>
          Here the nominal coefficient is {c.c.toFixed(0)} N·s/m and ζ is <b>{a.zeta.toFixed(2)}</b>
          . A stiffer spring lowers ζ at fixed damping. The actual force also depends on shaft
          speed, direction and valve settings.
        </p>
      </details>
    </>
  )
}

const fastRoad = modes.find((m) => m.id === 'fast-road')!
const surface = roads.find((r) => r.id === fastRoad.defaultRoadProfileId)!

function Road({ setup }: ExampleProps) {
  const [speed, setSpeed] = useState(surface.defaultSpeedKmh)
  const v = kmhToMs(speed)
  const wave = surface.features.find((f) => f.type === 'sine-wave')!
  const wavelength = wave.lengthM / (wave.cycles ?? 1)
  // Sample the actual road input in time, rather than stretching a stock sine wave.
  const trace = Array.from({ length: 501 }, (_, i) => {
    const t = i / 100
    return `${42 + 51 * t},${79 - 1100 * roadAt(surface, t * v).height}`
  }).join(' ')
  return (
    <>
      <Demo
        label="Road speed"
        unit="km/h"
        {...surface.speedRangeKmh}
        step={5}
        value={speed}
        set={setSpeed}
        description="Road height under the front wheel over five seconds. As speed rises more of the same road passes beneath the tyre."
        diagram={
          <>
            <text x="42" y="20">
              Road height at front wheel (mm)
            </text>
            <path d="M42 35V123H297M42 79H297" stroke="#91a39b" fill="none" />
            <g textAnchor="end">
              <text x="35" y="40">
                40
              </text>
              <text x="35" y="84">
                0
              </text>
              <text x="35" y="128">
                −40
              </text>
            </g>
            <polyline points={trace} stroke="var(--signal)" fill="none" strokeWidth="2" />
            {Array.from({ length: 6 }, (_, i) => (
              <text key={i} x={42 + i * 51} y="149" textAnchor="middle">
                {i} s
              </text>
            ))}
          </>
        }
        readings={[
          ['First wave frequency', (v / wavelength).toFixed(2) + ' Hz'],
          ['Delay to rear wheels', Math.round(setup.baseMm / v) + ' ms'],
        ]}
      />
      <p>
        Fast Road uses a synthetic {surface.lengthM} m loop with waves, short bumps and a dip. The
        first waves span {wavelength} m per cycle. Divide speed in metres per second by that length
        to get their frequency. The rear delay is your {mmToM(setup.baseMm).toFixed(2)} m wheelbase
        divided by speed.
      </p>
      <details>
        <summary>How to read a road test</summary>
        <p>
          These waves build up and fade out, so one frequency only describes the underlying pattern.
          Front and rear ride frequencies and damping also affect pitch. Compare the full run before
          drawing conclusions.
        </p>
        <p>
          Root mean square (RMS) means squaring the samples, averaging them and taking the square
          root. The lab uses RMS for body acceleration and for tyre load changes relative to static
          load. Zero total load means the tyre loses contact in the simulation. Vertical load alone
          cannot predict cornering grip.
        </p>
      </details>
    </>
  )
}

function Geometry({ setup }: ExampleProps) {
  const [travel, setTravel] = useState(10)
  const angle = camberAt(-1, -0.2, travel)
  const roll = rollStiffness(staticModal(setup).front.kw, 1500, 0)
  return (
    <>
      <Demo
        label="Wheel travel"
        unit="mm"
        min={-20}
        max={20}
        value={travel}
        set={setTravel}
        description="Front view of a wheel. The top tilts inwards as the wheel moves up. Angle exaggerated ten times."
        diagram={
          <>
            <text x="19" y="32">
              Inboard
            </text>
            <text x="301" y="32" textAnchor="end">
              Outboard
            </text>
            <g transform={`translate(160 ${80 - travel})`}>
              <g transform={`rotate(${angle * 10})`}>
                <rect x="-21" y="-46" width="42" height="92" rx="7" fill="#8aa99b" />
                <path d="M-11 -46V46 M11 -46V46" stroke="#577668" strokeWidth="4" />
                <path d="M0 -54V54" stroke="var(--signal)" strokeWidth="3" />
              </g>
              <path d="M0 -60V60" stroke="currentColor" strokeDasharray="5 3" strokeWidth="2" />
            </g>
            <text x="19" y="145">
              Tilt ×10
            </text>
          </>
        }
        readings={[
          ['Example static angle', '−1.0°'],
          ['Estimated camber', angle.toFixed(2) + '°'],
        ]}
      />
      <p>
        This example assumes a change of −0.2° per 10 mm of upward travel. Negative travel means the
        wheel drops (droop). Your car needs measured values. This straight-line estimate applies
        over a short range, with the body held level.
      </p>
      <details>
        <summary>How does body roll change the picture?</summary>
        <p>
          As the body leans in a turn, the wheel angle relative to the road also changes. The bench
          simulates vertical motion and pitch. It keeps the camber and roll calculations separate.
        </p>
        <p>
          Roll stiffness measures the torque needed for a degree of body lean. With your front wheel
          rates, a sample 1.50 m track width and no anti-roll bar, the front springs contribute{' '}
          <b>{roll.toFixed(1)} N·m/°</b>. Multiply wheel rate in N/m by track width squared in m²,
          halve it, then multiply by π/180. This assumes small angles, clear stops and rigid tyres.
          Add the installed bar stiffness in the same units.
        </p>
      </details>
    </>
  )
}
