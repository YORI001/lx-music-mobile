import settingState from '@/store/setting/state'
import { existsFile, externalStorageDirectoryPath } from '@/utils/fs'
import { formatMusicName } from '@/utils/tools'

export const getDefaultSavePath = () => `${externalStorageDirectoryPath}/Music/lx-music`

export const getDownloadSavePath = () => settingState.setting['download.savePath'] || getDefaultSavePath()

export const filterFileName = (name: string): string => {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'unknown'
}

export const getExtFromQuality = (quality: LX.Quality): LX.Download.FileExt => {
  switch (quality) {
    case 'flac':
    case 'flac24bit':
      return 'flac'
    case 'ape':
      return 'ape'
    case 'wav':
      return 'wav'
    case '128k':
    case '320k':
    default:
      return 'mp3'
  }
}

export const buildDownloadFileName = (musicInfo: LX.Music.MusicInfoOnline, ext: LX.Download.FileExt): string => {
  const rawName = formatMusicName(settingState.setting['download.fileName'], musicInfo.name, musicInfo.singer)
  return `${filterFileName(rawName)}.${ext}`
}

export const buildDownloadFilePath = (fileName: string): string => {
  const dir = getDownloadSavePath().replace(/\/+$/, '')
  return `${dir}/${fileName}`
}

export const getDownloadFilePath = async(musicInfo: LX.Download.ListItem): Promise<string> => {
  if (!musicInfo.metadata.filePath) return ''
  return (await existsFile(musicInfo.metadata.filePath)) ? musicInfo.metadata.filePath : ''
}

export const formatDownloadSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let idx = 0
  let val = bytes
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx++
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`
}
