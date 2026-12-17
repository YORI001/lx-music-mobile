import downloadState, { DOWNLOAD_STATUS } from '@/store/download/state'
import downloadActions from '@/store/download/action'
import settingState from '@/store/setting/state'
import { getDownloadList } from '@/utils/data'
import {
  downloadFile,
  existsFile,
  mkdir,
  moveFile,
  stopDownload,
  temporaryDirectoryPath,
  unlink,
  writeFile,
} from '@/utils/fs'
import { writeLyric, writeMetadata, writePic } from '@/utils/localMediaMetadata'
import { requestStoragePermission, toast } from '@/utils/tools'
import { getLyricInfo as getOnlineLyricInfo, getMusicUrl as getOnlineMusicUrl, getPicUrl as getOnlinePicUrl } from '@/core/music/online'
import { getPlayQuality } from '@/core/music/utils'
import { log } from '@/utils/log'
import {
  buildDownloadFileName,
  buildDownloadFilePath,
  formatDownloadSize,
  getDownloadSavePath,
  getExtFromQuality,
} from './utils'

const activeJobs = new Map<string, number>()
const cancelledTasks = new Set<string>()

export const initDownload = async() => {
  const list = await getDownloadList()
  downloadActions.initList(list)
}

const resolveTargetQuality = (musicInfo: LX.Music.MusicInfoOnline, quality?: LX.Quality): LX.Quality => {
  const preferred = quality ?? (
    settingState.setting['download.quality'] === 'auto'
      ? settingState.setting['player.playQuality']
      : settingState.setting['download.quality']
  )
  return getPlayQuality(preferred, musicInfo)
}

export const createDownloadTask = (musicInfo: LX.Music.MusicInfoOnline, quality?: LX.Quality): LX.Download.ListItem => {
  const targetQuality = resolveTargetQuality(musicInfo, quality)
  const ext = getExtFromQuality(targetQuality)
  const fileName = buildDownloadFileName(musicInfo, ext)
  const filePath = buildDownloadFilePath(fileName)
  return {
    id: `${musicInfo.id}_${targetQuality}`,
    isComplate: false,
    status: DOWNLOAD_STATUS.WAITING,
    statusText: global.i18n.t('download_status_waiting'),
    downloaded: 0,
    total: 0,
    progress: 0,
    speed: '',
    metadata: {
      musicInfo,
      url: null,
      quality: targetQuality,
      ext,
      fileName,
      filePath,
    },
  }
}

const ensureSaveDir = async() => {
  const saveDir = getDownloadSavePath()
  if (!await existsFile(saveDir)) {
    await mkdir(saveDir)
  }
}

const writePostMetadata = async(task: LX.Download.ListItem) => {
  const { musicInfo, filePath } = task.metadata

  if (settingState.setting['download.isWriteTags']) {
    try {
      await writeMetadata(filePath, {
        name: musicInfo.name,
        singer: musicInfo.singer,
        albumName: musicInfo.meta.albumName,
      })
    } catch (err) {
      log.warn('writeMetadata failed:', err)
    }
  }

  if (settingState.setting['download.isEmbedPic']) {
    try {
      const picUrl = await getOnlinePicUrl({ musicInfo, isRefresh: false, allowToggleSource: true })
      if (picUrl) {
        const picTempPath = `${temporaryDirectoryPath}/dl_pic_${task.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`
        const { promise } = downloadFile(picUrl, picTempPath)
        const res = await promise
        if (res.statusCode >= 200 && res.statusCode < 300) {
          await writePic(filePath, picTempPath)
        }
        await unlink(picTempPath).catch(() => {})
      }
    } catch (err) {
      log.warn('writePic failed:', err)
    }
  }

  if (settingState.setting['download.isEmbedLyric'] || settingState.setting['download.isDownloadLrc']) {
    try {
      const lyricInfo = await getOnlineLyricInfo({ musicInfo, isRefresh: false, allowToggleSource: true })
      if (lyricInfo.lyric) {
        if (settingState.setting['download.isEmbedLyric']) {
          await writeLyric(filePath, lyricInfo.lyric).catch((err: unknown) => {
            log.warn('writeLyric failed:', err)
          })
        }
        if (settingState.setting['download.isDownloadLrc']) {
          const lrcPath = filePath.replace(/\.[^.]+$/, '.lrc')
          await writeFile(lrcPath, lyricInfo.lyric, 'utf8').catch((err: unknown) => {
            log.warn('write lrc file failed:', err)
          })
        }
      }
    } catch (err) {
      log.warn('getLyricInfo failed:', err)
    }
  }
}

const executeDownload = async(task: LX.Download.ListItem) => {
  const { id } = task
  cancelledTasks.delete(id)

  downloadActions.updateTask(id, {
    status: DOWNLOAD_STATUS.RUN,
    statusText: global.i18n.t('download_status_getting_url'),
    speed: '',
  })

  try {
    await ensureSaveDir()
    const url = await getOnlineMusicUrl({
      musicInfo: task.metadata.musicInfo,
      quality: task.metadata.quality,
      isRefresh: false,
      allowToggleSource: true,
    })

    if (cancelledTasks.has(id)) return

    downloadActions.updateTaskMetadata(id, { url })

    const tempPath = `${task.metadata.filePath}.downloading`
    if (await existsFile(tempPath)) {
      await unlink(tempPath).catch(() => {})
    }

    let lastTime = Date.now()
    let lastBytes = 0

    downloadActions.updateTask(id, {
      status: DOWNLOAD_STATUS.RUN,
      statusText: global.i18n.t('download_status_downloading'),
    })

    const { jobId, promise } = downloadFile(url, tempPath, {
      progressInterval: 500,
      progressDivider: 1,
      begin: (res) => {
        if (cancelledTasks.has(id)) return
        downloadActions.updateTask(id, {
          total: res.contentLength > 0 ? res.contentLength : 0,
        })
      },
      progress: (res) => {
        if (cancelledTasks.has(id)) return
        const now = Date.now()
        const elapsed = (now - lastTime) / 1000
        let speed = ''
        if (elapsed >= 0.4) {
          const delta = Math.max(0, res.bytesWritten - lastBytes)
          speed = `${formatDownloadSize(delta / elapsed)}/s`
          lastTime = now
          lastBytes = res.bytesWritten
        }
        const total = res.contentLength > 0 ? res.contentLength : 0
        const progress = total > 0 ? Math.min(99, Math.floor((res.bytesWritten / total) * 100)) : 0
        downloadActions.updateTask(id, {
          downloaded: res.bytesWritten,
          total,
          progress,
          ...(speed ? { speed } : {}),
        })
      },
    })

    activeJobs.set(id, jobId)
    const res = await promise
    activeJobs.delete(id)

    if (cancelledTasks.has(id)) {
      await unlink(tempPath).catch(() => {})
      return
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      await unlink(tempPath).catch(() => {})
      throw new Error(`HTTP ${res.statusCode}`)
    }

    if (await existsFile(task.metadata.filePath)) {
      await unlink(task.metadata.filePath).catch(() => {})
    }
    await moveFile(tempPath, task.metadata.filePath)

    downloadActions.updateTask(id, {
      statusText: global.i18n.t('download_status_writing_tags'),
      progress: 99,
      speed: '',
    })

    await writePostMetadata(task)

    downloadActions.updateTask(id, {
      isComplate: true,
      status: DOWNLOAD_STATUS.COMPLETED,
      statusText: global.i18n.t('download_status_completed'),
      progress: 100,
      speed: '',
    })
  } catch (err: any) {
    activeJobs.delete(id)
    if (cancelledTasks.has(id)) return
    downloadActions.updateTask(id, {
      status: DOWNLOAD_STATUS.ERROR,
      statusText: err?.message || global.i18n.t('download_status_error'),
      speed: '',
    })
  } finally {
    runQueue()
  }
}

export const runQueue = () => {
  const maxNum = settingState.setting['download.maxDownloadNum'] || 3
  const runningCount = downloadState.list.filter(i => i.status === DOWNLOAD_STATUS.RUN).length
  let availableSlots = maxNum - runningCount
  if (availableSlots <= 0) return

  for (const item of downloadState.list) {
    if (availableSlots <= 0) break
    if (item.status === DOWNLOAD_STATUS.WAITING) {
      availableSlots--
      void executeDownload(item)
    }
  }
}

export const startDownloadTasks = async(musicInfos: LX.Music.MusicInfoOnline[], quality?: LX.Quality) => {
  if (!musicInfos.length) return
  const granted = await requestStoragePermission()
  if (!granted) {
    toast(global.i18n.t('download_permission_denied'))
    return
  }

  const existingIds = new Set(downloadState.list.map(i => i.id))
  const tasks = musicInfos
    .map(m => createDownloadTask(m, quality))
    .filter(t => !existingIds.has(t.id))

  if (!tasks.length) {
    toast(global.i18n.t('download_already_in_list'))
    return
  }

  downloadActions.addTasks(tasks, settingState.setting['list.addMusicLocationType'])
  toast(global.i18n.t('download_add_tip', { num: tasks.length }))
  runQueue()
}

export const pauseDownloadTask = (id: string) => {
  const item = downloadState.list.find(i => i.id === id)
  if (!item || (item.status !== DOWNLOAD_STATUS.RUN && item.status !== DOWNLOAD_STATUS.WAITING)) return

  cancelledTasks.add(id)
  const jobId = activeJobs.get(id)
  if (jobId != null) {
    stopDownload(jobId)
    activeJobs.delete(id)
  }
  downloadActions.updateTask(id, {
    status: DOWNLOAD_STATUS.PAUSE,
    statusText: global.i18n.t('download_status_pause'),
    speed: '',
  })
  runQueue()
}

export const resumeDownloadTask = (id: string) => {
  const item = downloadState.list.find(i => i.id === id)
  if (!item || item.status === DOWNLOAD_STATUS.RUN || item.status === DOWNLOAD_STATUS.COMPLETED) return
  cancelledTasks.delete(id)
  downloadActions.updateTask(id, {
    status: DOWNLOAD_STATUS.WAITING,
    statusText: global.i18n.t('download_status_waiting'),
    speed: '',
  })
  runQueue()
}

export const startAllDownloads = () => {
  for (const item of downloadState.list) {
    if (item.status === DOWNLOAD_STATUS.PAUSE || item.status === DOWNLOAD_STATUS.ERROR) {
      cancelledTasks.delete(item.id)
      downloadActions.updateTask(item.id, {
        status: DOWNLOAD_STATUS.WAITING,
        statusText: global.i18n.t('download_status_waiting'),
        speed: '',
      })
    }
  }
  runQueue()
}

export const pauseAllDownloads = () => {
  for (const item of downloadState.list) {
    if (item.status === DOWNLOAD_STATUS.RUN || item.status === DOWNLOAD_STATUS.WAITING) {
      pauseDownloadTask(item.id)
    }
  }
}

export const removeDownloadTask = async(ids: string[], deleteFile = false) => {
  for (const id of ids) {
    cancelledTasks.add(id)
    const jobId = activeJobs.get(id)
    if (jobId != null) {
      stopDownload(jobId)
      activeJobs.delete(id)
    }
    const item = downloadState.list.find(i => i.id === id)
    if (item) {
      const tempPath = `${item.metadata.filePath}.downloading`
      await unlink(tempPath).catch(() => {})
      if (deleteFile && item.metadata.filePath) {
        await unlink(item.metadata.filePath).catch(() => {})
      }
    }
  }
  downloadActions.removeTasks(ids)
  runQueue()
}
