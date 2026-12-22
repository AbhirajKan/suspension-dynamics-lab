import { AlertTriangle, Check, X } from 'lucide-react'
import type { Rating } from '../physics/modeEvaluator'

const TEXT = { pass: 'On target', caution: 'Close', warning: 'Off target' }

/** Status always carries an icon and a word, never colour alone. */
export default function Status({ status, text }: { status: Rating['status']; text?: string }) {
  const Icon = status === 'pass' ? Check : status === 'caution' ? AlertTriangle : X
  return (
    <span className={`status ${status}`}>
      <Icon aria-hidden="true" /> {text ?? TEXT[status]}
    </span>
  )
}
