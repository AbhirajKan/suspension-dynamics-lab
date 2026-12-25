import { useRef, useState, useId } from 'react'
import { CircleHelp } from 'lucide-react'
import { PageLink } from '../lib/navigation'

const explanations = {
  springs: [
    'Spring rate',
    'The force needed for each millimetre of spring compression. The wheel feels a different rate because the suspension acts as a lever.',
  ],
  dampers: [
    'Damping ratio',
    'Resistance to bouncing relative to critical damping. Stiffer springs with unchanged dampers can lower this ratio.',
  ],
  travel: [
    'Bump stops',
    'A bump stop adds spring force near the end of compression. Lowering can close the gap and leave the stop carrying load even while parked.',
  ],
  road: [
    'Road inputs',
    'The rear wheel meets the same bump after the car travels one wheelbase. Speed changes that delay and the rate at which the wheels encounter bumps.',
  ],
  geometry: [
    'Roll and camber',
    'Roll tilts the body. Camber describes wheel tilt. These worksheets use measured inputs, independently of the vertical ride simulation.',
  ],
}

export function Explain({ topic }: { topic: keyof typeof explanations }) {
  const [name, text] = explanations[topic]
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  return (
    <span
      className="help"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false)
          button.current?.focus()
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={'Explain ' + name.toLowerCase()}
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <CircleHelp aria-hidden="true" />
      </button>
      <span id={id} hidden={!open} className="explanation">
        {text}{' '}
        <PageLink to="learn" hash={'#' + topic}>
          Explore {name.toLowerCase()}
        </PageLink>
      </span>
    </span>
  )
}
