export const DOWNLOAD_STATUS = {
  RUN: 'run',
  WAITING: 'waiting',
  PAUSE: 'pause',
  ERROR: 'error',
  COMPLETED: 'completed',
} as const

export interface InitState {
  list: LX.Download.ListItem[]
}

const state: InitState = {
  list: [],
}

export default state
