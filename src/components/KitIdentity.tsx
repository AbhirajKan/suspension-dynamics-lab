import { useState } from 'react'
import { ExternalLink, ImageOff } from 'lucide-react'
import type { Kit } from '../types'
import { kitTitle } from '../state/setup'
import './KitIdentity.css'

export default function KitIdentity({ kit }: { kit: Kit }) {
  const [failed, setFailed] = useState(false)
  const { sources = [] } = kit
  const photo = sources.find((source) => source.photo)?.photo
  const name = kitTitle(kit)

  return (
    <div className="kit-identity">
      <figure>
        {photo && !failed ? (
          <>
            <img
              src={photo.url}
              alt={photo.alt}
              width={120}
              height={90}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
            />
            <figcaption>{photo.caption}</figcaption>
          </>
        ) : (
          <>
            <span>
              <ImageOff aria-hidden="true" />
            </span>
            <figcaption>{photo ? 'Photo offline' : 'No photo'}</figcaption>
          </>
        )}
      </figure>
      <div>
        <h3>{name}</h3>
        {kit.partNumber && <small>Part {kit.partNumber}</small>}
        {sources.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
            {source.label}
            <ExternalLink aria-hidden="true" />
            <span className="sr"> for {name} (opens in a new tab)</span>
          </a>
        ))}
      </div>
    </div>
  )
}
