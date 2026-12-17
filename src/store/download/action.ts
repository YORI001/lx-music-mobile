import state, { DOWNLOAD_STATUS } from './state'
import { saveDownloadList } from '@/utils/data'

const emitUpdate = () => {
  global.state_event.downloadListUpdated([...state.list])
  saveDownloadList(state.list)
}

export default {
  initList(list: LX.Download.ListItem[]) {
    state.list = list.map(item => {
      if (item.status === DOWNLOAD_STATUS.RUN || item.status === DOWNLOAD_STATUS.WAITING) {
        return {
          ...item,
          status: DOWNLOAD_STATUS.PAUSE,
          statusText: global.i18n.t('download_status_pause'),
          speed: '',
        }
      }
      return item
    })
    global.state_event.downloadListUpdated([...state.list])
  },

  addTasks(items: LX.Download.ListItem[], addMusicLocationType: LX.AddMusicLocationType = 'top') {
    const existingIds = new Set(state.list.map(i => i.id))
    const newItems = items.filter(i => !existingIds.has(i.id))
    if (!newItems.length) return
    if (addMusicLocationType === 'top') {
      state.list.unshift(...newItems)
    } else {
      state.list.push(...newItems)
    }
    emitUpdate()
  },

  updateTask(id: string, data: Partial<LX.Download.ListItem>) {
    const index = state.list.findIndex(i => i.id === id)
    if (index < 0) return
    state.list[index] = {
      ...state.list[index],
      ...data,
    }
    emitUpdate()
  },

  updateTaskMetadata(id: string, metadata: Partial<LX.Download.ListItem['metadata']>) {
    const index = state.list.findIndex(i => i.id === id)
    if (index < 0) return
    state.list[index] = {
      ...state.list[index],
      metadata: {
        ...state.list[index].metadata,
        ...metadata,
      },
    }
    emitUpdate()
  },

  removeTasks(ids: string[]) {
    const idSet = new Set(ids)
    const nextList = state.list.filter(i => !idSet.has(i.id))
    if (nextList.length === state.list.length) return
    state.list = nextList
    emitUpdate()
  },

  clearTasks(status?: LX.Download.DownloadTaskStatus) {
    if (!status) {
      state.list = []
    } else {
      state.list = state.list.filter(i => i.status !== status)
    }
    emitUpdate()
  },
}
