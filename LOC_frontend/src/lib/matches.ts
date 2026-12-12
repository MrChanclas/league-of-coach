import { MATCH_QUEUE_LABELS } from '../constants'

export function getQueueLabel(queueId: number) {
  return MATCH_QUEUE_LABELS[queueId] ?? 'PARTIDA'
}
