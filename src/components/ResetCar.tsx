import { useRef } from 'react'
import { RotateCcw } from 'lucide-react'

export default function ResetCar({ name, reset }: { name: string; reset: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="reset-car" onClick={() => dialog.current?.showModal()}>
        <RotateCcw aria-hidden="true" /> Start over
      </button>
      <dialog ref={dialog} aria-labelledby="reset-title" aria-describedby="reset-copy">
        <h2 id="reset-title">Start over with the {name}?</h2>
        <p id="reset-copy">
          Restore this car and its comparison to stock, reset the test to Fast Road at 80 km/h and
          choose a new goal. Your other car, paint, saved runs and shortlists stay here.
        </p>
        <div className="tools">
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            className="primary"
            onClick={() => {
              dialog.current?.close()
              reset()
            }}
          >
            Reset car and test
          </button>
        </div>
      </dialog>
    </>
  )
}
