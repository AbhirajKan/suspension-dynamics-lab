import { catalogue, type Conditions } from './catalogue'

self.onmessage = ({ data }: MessageEvent<Conditions>) => self.postMessage(catalogue(data))
